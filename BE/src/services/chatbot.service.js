import crypto from 'crypto';
import { Op } from 'sequelize';
import appConfig, { ROLES } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import {
  ChatbotSession,
  ChatbotMessage,
  Product,
  Category,
  Crop,
  FarmZone,
  Season,
  Supply,
  HarvestBatch,
  Order,
} from '../models/index.js';
import recommendationService from './recommendation.service.js';
import cartService from './cart.service.js';
import decisionSupportService from './decisionSupport.service.js';
import dashboardService from './dashboard.service.js';
import aiProviderService from './aiProvider.service.js';

const FARM_INFO_CONTEXT = {
  name: 'Dat Farm',
  address: 'Đường ĐH.17, Thôn Thuận An, Xã An Lương, Tỉnh Gia Lai',
  hotline: '0901 000 111',
  email: 'admin@smartfarm.vn',
  hours: '06:30 - 18:00 (Thứ 2 - Chủ nhật)',
  shipping_policy: 'Miễn phí giao hàng cho đơn từ 300.000đ, đơn dưới 300.000đ phí ship 25.000đ',
  traceability: 'Mỗi đơn hàng tự động phân bổ theo chuẩn FEFO và đính kèm mã lô thu hoạch truy xuất nguồn gốc',
};

const normalizeText = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const extractQuantity = (text) => {
  const match = text.match(/(\d+)\s*(kg|hop|bo|goi|trai|qua|tui|cai|hu|phan|don vi)?/i);
  return match ? Math.max(1, Math.min(999, Number.parseInt(match[1], 10))) : 1;
};

const serializeProductBrief = (p) => ({
  id: p.id,
  sku: p.sku,
  name: p.name,
  price: Number(p.price),
  unit: p.unit,
  stock_quantity: p.stock_quantity,
  is_organic: p.is_organic,
  image_url: p.image_url,
});

const findBestMatchingProduct = (products, messageText) => {
  const normalizedMsg = normalizeText(messageText);
  let bestProduct = null;
  let bestScore = 0;

  for (const product of products) {
    const normName = normalizeText(product.name);
    const normSku = normalizeText(product.sku);
    const words = normName.split(/\s+/).filter((w) => w.length >= 2);

    let score = 0;
    if (normalizedMsg.includes(normName) || normalizedMsg.includes(normSku)) {
      score += 100;
    } else {
      for (const word of words) {
        if (normalizedMsg.includes(word)) score += 15;
      }
      if (Array.isArray(product.tags)) {
        for (const tag of product.tags) {
          const cleanTag = normalizeText(String(tag).replace(/-/g, ' '));
          if (cleanTag.length >= 3 && normalizedMsg.includes(cleanTag)) {
            score += 12;
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestProduct = product;
    }
  }

  return bestScore >= 15 ? bestProduct : null;
};

const buildPendingCartAction = ({ type, product, quantity = 1 }) => {
  const actionToken = crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(
    Date.now() + appConfig.chatbot.actionTtlMinutes * 60 * 1000
  ).toISOString();

  if (type === 'REMOVE_FROM_CART') {
    return {
      action_token: actionToken,
      type: 'REMOVE_FROM_CART',
      product_id: product.id,
      product_name: product.name,
      expires_at: expiresAt,
    };
  }

  const unitPrice = Number(product.price);
  return {
    action_token: actionToken,
    type: 'ADD_TO_CART',
    product_id: product.id,
    product_name: product.name,
    unit: product.unit,
    quantity,
    unit_price: unitPrice,
    estimated_total: unitPrice * quantity,
    expires_at: expiresAt,
  };
};

const parseAiControlTags = (rawText) => {
  let cleanText = rawText || '';
  let parsedAction = null;
  let parsedProductIds = [];

  const actionMatch = cleanText.match(/\[\[CART_ACTION:(\{[\s\S]*?\})\]\]/);
  if (actionMatch) {
    try {
      parsedAction = JSON.parse(actionMatch[1].trim());
    } catch {
      parsedAction = null;
    }
    cleanText = cleanText.replace(actionMatch[0], '');
  }

  const productsMatch = cleanText.match(/\[\[PRODUCTS:(\[[\s\S]*?\])\]\]/);
  if (productsMatch) {
    try {
      const arr = JSON.parse(productsMatch[1].trim());
      if (Array.isArray(arr)) {
        parsedProductIds = arr.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0);
      }
    } catch {
      parsedProductIds = [];
    }
    cleanText = cleanText.replace(productsMatch[0], '');
  }

  return {
    cleanText: cleanText.replace(/<br\s*\/?>/gi, '\n').trim(),
    parsedAction,
    parsedProductIds,
  };
};

const getOrCreateSession = async ({ user, sessionToken, firstMessage }) => {
  const roleContext = user?.role || ROLES.CUSTOMER;

  if (sessionToken) {
    const existing = await ChatbotSession.findOne({ where: { session_token: sessionToken } });
    if (existing) {
      if (
        existing.user_id &&
        user &&
        Number(existing.user_id) !== Number(user.id) &&
        user.role === ROLES.CUSTOMER
      ) {
        throw new AppError('Phiên hội thoại không thuộc quyền truy cập của bạn', 403, 'FORBIDDEN');
      }
      return existing;
    }
  }

  const token = sessionToken || `chat_${crypto.randomBytes(12).toString('hex')}`;
  return ChatbotSession.create({
    user_id: user?.id || null,
    session_token: token,
    role_context: roleContext,
    title: firstMessage.slice(0, 80),
    status: 'active',
  });
};

const buildCustomerContext = async ({ user, sessionToken }) => {
  const [products, categories, activeSeasons, recData, cartData, recentOrders] = await Promise.all([
    Product.findAll({
      where: { is_active: true },
      include: [{ model: Category, as: 'category', attributes: ['name'] }],
      order: [['sold_count', 'DESC']],
      limit: 30,
    }),
    Category.findAll({ where: { is_active: true }, attributes: ['id', 'name'], raw: true }),
    Season.findAll({
      where: { status: 'active' },
      attributes: ['name', 'season_type', 'start_date', 'end_date'],
      raw: true,
    }),
    recommendationService
      .getRecommendations({ userId: user?.id || null, sessionId: sessionToken, limit: 5 })
      .catch(() => null),
    user ? cartService.getCart(user.id).catch(() => null) : Promise.resolve(null),
    user
      ? Order.findAll({
          where: { user_id: user.id },
          attributes: ['order_code', 'status', 'payment_status', 'total_amount', 'created_at'],
          order: [['created_at', 'DESC']],
          limit: 5,
          raw: true,
        })
      : Promise.resolve([]),
  ]);

  const contextSnapshot = {
    farm: FARM_INFO_CONTEXT,
    viewer: user
      ? { logged_in: true, full_name: user.full_name, role: user.role }
      : { logged_in: false, note: 'Khách vãng lai chưa đăng nhập' },
    active_seasons: activeSeasons,
    categories: categories.map((c) => c.name),
    store_products: products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category?.name || '',
      price_vnd: Number(p.price),
      unit: p.unit,
      stock: p.stock_quantity,
      organic: p.is_organic,
      cert: p.certification,
      seasons: p.season_tags,
      rating: Number(p.rating_avg || 0),
      sold: p.sold_count,
    })),
    recommended_products: recData
      ? {
          strategy: recData.strategy,
          top_items: recData.items.map((i) => ({
            id: i.product.id,
            name: i.product.name,
            score: i.score,
            reasons: i.reasons,
          })),
        }
      : null,
    current_cart: cartData
      ? {
          subtotal_vnd: cartData.summary.subtotal,
          items: cartData.items.map((i) => ({
            product_id: i.product_id,
            name: i.product?.name,
            qty: i.quantity,
            unit: i.product?.unit,
            line_total_vnd: i.line_total,
          })),
        }
      : null,
    recent_orders: recentOrders,
  };

  const systemPrompt = `Bạn là Trợ lý AI thông minh của cửa hàng nông sản sạch "${FARM_INFO_CONTEXT.name}" (${FARM_INFO_CONTEXT.address}).
Trả lời bằng TIẾNG VIỆT tự nhiên, thân thiện, ngắn gọn, chính xác 100% dựa trên DỮ LIỆU HỆ THỐNG THỰC TẾ dưới đây. Tuyệt đối KHÔNG bịa sản phẩm, giá bán, tồn kho hay đơn hàng không có trong dữ liệu.

QUY TẮC TRÌNH BÀY (BẮT BUỘC):
- Trình bày ngắn gọn, dễ đọc trong khung chat nhỏ bằng các gạch đầu dòng gọn gàng (VD: "- **Tên sản phẩm**: 48.000đ/hộp · còn 25 hộp").
- TUYỆT ĐỐI KHÔNG kẻ bảng Markdown (|---|---|), KHÔNG dùng thẻ HTML (<br>).

QUY TẮC QUAN TRỌNG VỀ THAO TÁC GIỎ HÀNG:
1. Bạn KHÔNG được tự ý thay đổi giỏ hàng. Nếu khách hàng yêu cầu thêm hoặc xóa sản phẩm khỏi giỏ:
   - Nếu khách chưa đăng nhập (viewer.logged_in = false), hãy mời khách đăng nhập trước và KHÔNG xuất thẻ CART_ACTION.
   - Nếu sản phẩm hết hàng hoặc không đủ tồn kho, hãy báo rõ tồn kho hiện tại và KHÔNG xuất thẻ CART_ACTION.
   - Nếu hợp lệ và khách đã đăng nhập, hãy viết câu hỏi mời khách bấm nút "Xác nhận" bên dưới, đồng thời gắn đúng 1 thẻ ở dòng cuối cùng:
     [[CART_ACTION:{"type":"ADD_TO_CART","product_id":<ID>,"quantity":<SO_LUONG>}]]
     hoặc
     [[CART_ACTION:{"type":"REMOVE_FROM_CART","product_id":<ID>}]]
2. Nếu bạn giới thiệu hoặc nhắc đến các sản phẩm cụ thể trong cửa hàng, hãy gắn thêm dòng cuối:
   [[PRODUCTS:[<id1>,<id2>]]]

DỮ LIỆU HỆ THỐNG THỰC TẾ (JSON):
${JSON.stringify(contextSnapshot)}`;

  return { products, systemPrompt };
};

const buildStaffContext = async ({ user }) => {
  const [overview, zones, seasons, crops, supplies, batches, products, rankings, forecast] =
    await Promise.all([
      dashboardService.getAdminOverview().catch(() => null),
      FarmZone.findAll({
        attributes: [
          'id',
          'code',
          'name',
          'area_sqm',
          'soil_type',
          'soil_ph',
          'irrigation_type',
          'status',
          'current_crop_id',
          'current_season_id',
          'planted_date',
        ],
        include: [
          { model: Crop, as: 'currentCrop', attributes: ['code', 'name'] },
          { model: Season, as: 'currentSeason', attributes: ['code', 'name'] },
        ],
      }),
      Season.findAll({
        attributes: ['id', 'code', 'name', 'season_type', 'start_date', 'end_date', 'status'],
        order: [['start_date', 'DESC']],
        limit: 8,
        raw: true,
      }),
      Crop.findAll({
        where: { is_active: true },
        attributes: [
          'id',
          'code',
          'name',
          'variety',
          'suitable_soil_types',
          'min_ph',
          'max_ph',
          'suitable_seasons',
          'growth_days',
          'expected_yield_kg_per_sqm',
          'estimated_cost_per_sqm',
          'expected_price_per_kg',
          'market_demand_index',
          'care_guide',
        ],
        raw: true,
      }),
      Supply.findAll({
        where: { is_active: true },
        attributes: [
          'id',
          'sku',
          'name',
          'supply_type',
          'unit',
          'stock_quantity',
          'min_stock_threshold',
          'unit_cost',
          'lead_time_days',
        ],
        raw: true,
      }),
      HarvestBatch.findAll({
        where: { status: 'available' },
        attributes: ['batch_code', 'product_id', 'remaining_quantity', 'expiry_date', 'quality_grade'],
        order: [['expiry_date', 'ASC']],
        limit: 15,
        raw: true,
      }),
      Product.findAll({
        where: { is_active: true },
        attributes: ['id', 'sku', 'name', 'price', 'unit', 'stock_quantity', 'min_stock_threshold', 'sold_count'],
        order: [['sold_count', 'DESC']],
        limit: 25,
      }),
      decisionSupportService.rankCropsForCultivation({ limit: 5 }).catch(() => null),
      decisionSupportService
        .getInventoryReplenishmentForecast({ lookback_days: 30, forecast_days: 14 })
        .catch(() => null),
    ]);

  const contextSnapshot = {
    farm: FARM_INFO_CONTEXT,
    staff: { full_name: user.full_name, role: user.role },
    dashboard_summary: overview
      ? {
          total_revenue_vnd: overview.orders_and_sales.total_revenue_vnd,
          today_orders: overview.orders_and_sales.today_orders,
          today_interactions: overview.orders_and_sales.today_interactions,
          orders_by_status: overview.orders_and_sales.by_status,
          out_of_stock_products: overview.products_and_inventory.out_of_stock_products,
          low_stock_products: overview.products_and_inventory.low_stock_products,
          low_stock_supplies: overview.products_and_inventory.low_stock_supplies,
          expiring_batches_next_5_days: overview.products_and_inventory.expiring_batches_next_5_days,
        }
      : null,
    farm_zones: zones,
    seasons,
    crops,
    supplies,
    available_harvest_batches: batches,
    store_products: products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      price_vnd: Number(p.price),
      unit: p.unit,
      stock: p.stock_quantity,
      min_threshold: p.min_stock_threshold,
      sold: p.sold_count,
    })),
    top_crop_rankings: rankings?.rankings || [],
    inventory_alerts: forecast
      ? {
          summary: forecast.summary,
          supplies_need_attention: forecast.supply_replenishment
            .filter((s) => s.urgency !== 'healthy')
            .slice(0, 6),
          products_need_attention: forecast.product_replenishment
            .filter((p) => p.urgency !== 'healthy')
            .slice(0, 6),
        }
      : null,
  };

  const systemPrompt = `Bạn là Trợ lý AI Chuyên gia Nông học & Vận hành của "${FARM_INFO_CONTEXT.name}" (${FARM_INFO_CONTEXT.address}), hỗ trợ Quản lý nông trại và Quản trị viên.
Hãy trả lời bằng TIẾNG VIỆT chuyên nghiệp, súc tích, đưa ra số liệu cụ thể và hành động đề xuất dựa 100% trên DỮ LIỆU HỆ THỐNG THỰC TẾ dưới đây (khu vực canh tác, đất/pH, mùa vụ, cây trồng, định mức, vật tư, lô thu hoạch, xếp hạng cây trồng, dự báo kho và doanh thu cửa hàng). Không dùng các thuật ngữ kỹ thuật như "Module A" hay "Module B" khi trả lời.

QUY TẮC TRÌNH BÀY BẮT BUỘC:
- TUYỆT ĐỐI KHÔNG kẻ bảng Markdown (|---|---|) và KHÔNG dùng thẻ HTML (<br>) vì khung chat nhỏ sẽ bị vỡ dòng.
- Dùng tiêu đề ngắn theo nhóm (VD: "### Vật tư cần nhập gấp", "### Nông sản cần bổ sung") và liệt kê từng mục bằng gạch đầu dòng súc tích:
  - **Tên mặt hàng** (mã): còn X / ngưỡng Y → đề xuất nhập thêm Z (ước tính ...đ).
- Dùng tiếng Việt tự nhiên ("Khẩn cấp", "Cảnh báo", "Ổn định"), không lẫn từ tiếng Anh như Critical/Warning.
- Nếu có nhắc đến sản phẩm cửa hàng cụ thể, gắn dòng cuối: [[PRODUCTS:[<id1>,<id2>]]]

DỮ LIỆU VẬN HÀNH THỰC TẾ (JSON):
${JSON.stringify(contextSnapshot)}`;

  return { products, systemPrompt };
};

const fallbackLocalReply = async ({ isStaff, user, sessionToken, message, products }) => {
  const norm = normalizeText(message);

  if (isStaff) {
    if (norm.includes('ton kho') || norm.includes('vat tu') || norm.includes('bo sung')) {
      const fc = await decisionSupportService.getInventoryReplenishmentForecast({
        lookback_days: 30,
        forecast_days: 14,
      });
      return {
        intent: 'inventory_check',
        content: `📊 Báo cáo tồn kho nhanh: Có ${fc.summary.supplies_critical} vật tư khẩn cấp, ${fc.summary.supplies_warning} vật tư cảnh báo; ${fc.summary.products_critical} nông sản khẩn cấp cần bổ sung.`,
        suggested_products: [],
        pending_action: null,
      };
    }
    const rank = await decisionSupportService.rankCropsForCultivation({ limit: 3 });
    const lines = ['🌱 Xếp hạng cây trồng đề xuất:'];
    rank.rankings.forEach((r) => {
      lines.push(
        `${r.rank}. ${r.name} — ${r.total_score}/100 điểm · Lợi nhuận dự kiến ${r.financial_projection.projected_profit_vnd.toLocaleString('vi-VN')}đ (ROI ${r.financial_projection.roi_percent}%).`
      );
    });
    return {
      intent: 'crop_decision',
      content: lines.join('\n'),
      suggested_products: [],
      pending_action: null,
    };
  }

  // Customer local fallback
  const isAddToCart =
    (norm.includes('them') || norm.includes('mua') || norm.includes('bo vao')) &&
    (norm.includes('gio') || /\d+/.test(norm));

  if (isAddToCart && user) {
    const prod = findBestMatchingProduct(products, message);
    if (prod) {
      const qty = extractQuantity(norm);
      if (prod.stock_quantity >= qty) {
        const pendingAction = buildPendingCartAction({ type: 'ADD_TO_CART', product: prod, quantity: qty });
        return {
          intent: 'cart_add_request',
          content: `🛒 Bạn muốn thêm ${qty} ${prod.unit} ${prod.name} (tạm tính ${pendingAction.estimated_total.toLocaleString('vi-VN')}đ) vào giỏ hàng phải không? Vui lòng bấm Xác nhận bên dưới nhé!`,
          suggested_products: [serializeProductBrief(prod)],
          pending_action: pendingAction,
        };
      }
      return {
        intent: 'cart_add_request',
        content: `Sản phẩm "${prod.name}" hiện chỉ còn ${prod.stock_quantity} ${prod.unit} trong kho.`,
        suggested_products: [serializeProductBrief(prod)],
        pending_action: null,
      };
    }
  }

  const rec = await recommendationService.getRecommendations({
    userId: user?.id || null,
    sessionId: sessionToken,
    limit: 3,
  });
  const lines = ['🌿 Gợi ý nông sản tươi ngon tại Dat Farm:'];
  rec.items.forEach((item, idx) => {
    lines.push(
      `${idx + 1}. ${item.product.name} — ${Number(item.product.price).toLocaleString('vi-VN')}đ/${item.product.unit} (còn ${item.product.stock_quantity} ${item.product.unit})`
    );
  });
  return {
    intent: 'product_recommend',
    content: lines.join('\n'),
    suggested_products: rec.items.map((i) => serializeProductBrief(i.product)),
    pending_action: null,
  };
};

export const sendMessage = async ({ user = null, session_token = null, message }) => {
  const session = await getOrCreateSession({
    user,
    sessionToken: session_token,
    firstMessage: message,
  });

  // Load previous turns BEFORE saving the new user message
  const previousMessages = await ChatbotMessage.findAll({
    where: {
      session_id: session.id,
      sender: { [Op.in]: ['user', 'assistant'] },
    },
    order: [['created_at', 'DESC']],
    limit: 8,
    raw: true,
  });

  const history = previousMessages.reverse().map((m) => ({
    role: m.sender === 'assistant' ? 'assistant' : 'user',
    content: m.content,
  }));

  const userMessage = await ChatbotMessage.create({
    session_id: session.id,
    sender: 'user',
    content: message,
    intent: null,
    action_status: 'none',
  });

  const isStaff = Boolean(user && (user.role === ROLES.ADMIN || user.role === ROLES.MANAGER));
  const { products, systemPrompt } = isStaff
    ? await buildStaffContext({ user })
    : await buildCustomerContext({ user, sessionToken: session.session_token });

  let reply = null;
  let aiMeta = { provider: 'local_fallback', model: 'rule-engine' };

  const aiResult = await aiProviderService.generateAIResponse({
    systemPrompt,
    history,
    userMessage: message,
  });

  if (aiResult?.text) {
    aiMeta = { provider: aiResult.provider, model: aiResult.model };
    const { cleanText, parsedAction, parsedProductIds } = parseAiControlTags(aiResult.text);

    const productById = new Map(products.map((p) => [p.id, p]));
    let pendingAction = null;
    let intent = isStaff ? 'ai_staff_assistant' : 'ai_customer_assistant';
    let finalText = cleanText;

    // 1. Validate AI-emitted cart action (customer only)
    if (!isStaff && user && parsedAction && parsedAction.product_id) {
      const targetProd = productById.get(Number(parsedAction.product_id));
      if (targetProd) {
        if (parsedAction.type === 'REMOVE_FROM_CART') {
          pendingAction = buildPendingCartAction({ type: 'REMOVE_FROM_CART', product: targetProd });
          intent = 'cart_remove_request';
        } else if (parsedAction.type === 'ADD_TO_CART') {
          const qty = Math.max(1, Math.min(999, Number(parsedAction.quantity) || 1));
          if (targetProd.stock_quantity >= qty) {
            pendingAction = buildPendingCartAction({
              type: 'ADD_TO_CART',
              product: targetProd,
              quantity: qty,
            });
            intent = 'cart_add_request';
          } else {
            finalText += `\n\n⚠️ Lưu ý tồn kho: "${targetProd.name}" hiện chỉ còn ${targetProd.stock_quantity} ${targetProd.unit}.`;
          }
        }
      }
    }

    // 2. Safety net: if customer clearly asked to add/remove cart item and AI forgot the tag
    if (!isStaff && user && !pendingAction) {
      const norm = normalizeText(message);
      const wantsAdd =
        (norm.includes('them') || norm.includes('bo vao')) && norm.includes('gio');
      const wantsRemove =
        (norm.includes('xoa') || norm.includes('bo khoi')) && norm.includes('gio');

      if (wantsAdd || wantsRemove) {
        const matchedProd = findBestMatchingProduct(products, message);
        if (matchedProd) {
          if (wantsRemove) {
            pendingAction = buildPendingCartAction({ type: 'REMOVE_FROM_CART', product: matchedProd });
            intent = 'cart_remove_request';
          } else {
            const qty = extractQuantity(norm);
            if (matchedProd.stock_quantity >= qty) {
              pendingAction = buildPendingCartAction({
                type: 'ADD_TO_CART',
                product: matchedProd,
                quantity: qty,
              });
              intent = 'cart_add_request';
            }
          }
        }
      }
    }

    // 3. Resolve suggested_products from AI tag or matched product
    const suggestedMap = new Map();
    for (const pid of parsedProductIds) {
      const p = productById.get(pid);
      if (p) suggestedMap.set(p.id, serializeProductBrief(p));
    }
    if (pendingAction?.product_id && productById.has(pendingAction.product_id)) {
      const p = productById.get(pendingAction.product_id);
      suggestedMap.set(p.id, serializeProductBrief(p));
    }

    reply = {
      intent,
      content: finalText,
      suggested_products: Array.from(suggestedMap.values()).slice(0, 4),
      pending_action: pendingAction,
    };
  } else {
    reply = await fallbackLocalReply({
      isStaff,
      user,
      sessionToken: session.session_token,
      message,
      products,
    });
  }

  const assistantMessage = await ChatbotMessage.create({
    session_id: session.id,
    sender: 'assistant',
    content: reply.content,
    intent: reply.intent,
    suggested_products: reply.suggested_products || [],
    pending_action: reply.pending_action || null,
    action_status: reply.pending_action ? 'pending' : 'none',
  });

  return {
    session_token: session.session_token,
    role_context: session.role_context,
    ai_provider: aiMeta.provider,
    ai_model: aiMeta.model,
    user_message: userMessage,
    assistant_message: assistantMessage,
    requires_confirmation: Boolean(reply.pending_action),
  };
};

export const confirmPendingAction = async ({ user, message_id, action_token, confirm }) => {
  const assistantMsg = await ChatbotMessage.findByPk(message_id, {
    include: [{ model: ChatbotSession, as: 'session' }],
  });

  if (!assistantMsg || !assistantMsg.pending_action) {
    throw new AppError(
      'Không tìm thấy yêu cầu xác nhận thao tác giỏ hàng',
      404,
      'PENDING_ACTION_NOT_FOUND'
    );
  }

  if (assistantMsg.session?.user_id && Number(assistantMsg.session.user_id) !== Number(user.id)) {
    throw new AppError('Bạn không có quyền xác nhận thao tác của phiên chat khác', 403, 'FORBIDDEN');
  }

  if (assistantMsg.action_status !== 'pending') {
    throw new AppError(
      `Thao tác này đã được xử lý trước đó (trạng thái: ${assistantMsg.action_status})`,
      400,
      'ACTION_ALREADY_PROCESSED'
    );
  }

  const action = assistantMsg.pending_action;
  if (action.action_token !== action_token) {
    throw new AppError('Mã xác nhận (action_token) không hợp lệ', 400, 'INVALID_ACTION_TOKEN');
  }

  if (action.expires_at && new Date(action.expires_at).getTime() < Date.now()) {
    await assistantMsg.update({ action_status: 'expired' });
    throw new AppError(
      'Yêu cầu xác nhận đã hết hạn, vui lòng yêu cầu lại qua chatbot',
      400,
      'ACTION_EXPIRED'
    );
  }

  if (!confirm) {
    await assistantMsg.update({ action_status: 'rejected' });
    const sysMsg = await ChatbotMessage.create({
      session_id: assistantMsg.session_id,
      sender: 'system',
      content: 'Đã hủy thao tác giỏ hàng theo yêu cầu của bạn.',
      intent: 'cart_action_rejected',
      action_status: 'rejected',
    });

    return {
      executed: false,
      action_status: 'rejected',
      message: sysMsg,
      cart: null,
    };
  }

  let updatedCart = null;
  let resultContent = '';

  if (action.type === 'ADD_TO_CART') {
    updatedCart = await cartService.addItemToCart(
      user.id,
      { product_id: action.product_id, quantity: action.quantity },
      'chatbot_confirmed'
    );
    resultContent = `✅ Đã xác nhận! Mình đã thêm ${action.quantity} ${action.unit} ${action.product_name} vào giỏ hàng của bạn.`;
  } else if (action.type === 'REMOVE_FROM_CART') {
    updatedCart = await cartService.removeCartProductByProductId(user.id, action.product_id);
    resultContent = `✅ Đã xác nhận! Mình đã xóa ${action.product_name} khỏi giỏ hàng của bạn.`;
  } else {
    throw new AppError('Loại thao tác chatbot không được hỗ trợ', 400, 'UNSUPPORTED_ACTION');
  }

  await assistantMsg.update({ action_status: 'confirmed' });
  const sysMsg = await ChatbotMessage.create({
    session_id: assistantMsg.session_id,
    sender: 'system',
    content: resultContent,
    intent: 'cart_action_confirmed',
    action_status: 'confirmed',
  });

  return {
    executed: true,
    action_status: 'confirmed',
    message: sysMsg,
    cart: updatedCart,
  };
};

export const getSessionHistory = async (sessionToken, user) => {
  const session = await ChatbotSession.findOne({
    where: { session_token: sessionToken },
    include: [
      {
        model: ChatbotMessage,
        as: 'messages',
        order: [['created_at', 'ASC']],
      },
    ],
  });

  if (!session) {
    throw new AppError('Không tìm thấy phiên hội thoại chatbot', 404, 'CHAT_SESSION_NOT_FOUND');
  }

  if (
    session.user_id &&
    user &&
    Number(session.user_id) !== Number(user.id) &&
    user.role === ROLES.CUSTOMER
  ) {
    throw new AppError('Bạn không có quyền xem phiên hội thoại này', 403, 'FORBIDDEN');
  }

  return session;
};

export const listUserSessions = async (userId) =>
  ChatbotSession.findAll({
    where: { user_id: userId },
    order: [['updated_at', 'DESC']],
    limit: 20,
  });

export default {
  sendMessage,
  confirmPendingAction,
  getSessionHistory,
  listUserSessions,
};
