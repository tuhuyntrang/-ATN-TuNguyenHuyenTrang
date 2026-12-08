import { INTERACTION_TYPES, INTERACTION_WEIGHTS } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { sequelize, Review, Product, User, UserInteraction } from '../models/index.js';

const recalculateProductRating = async (productId, transaction) => {
  const stats = await Review.findOne({
    where: { product_id: productId },
    attributes: [
      [sequelize.fn('COUNT', sequelize.col('id')), 'review_count'],
      [sequelize.fn('COALESCE', sequelize.fn('AVG', sequelize.col('rating')), 0), 'rating_avg'],
    ],
    raw: true,
    transaction,
  });

  await Product.update(
    {
      review_count: Number(stats?.review_count || 0),
      rating_avg: Number(Number(stats?.rating_avg || 0).toFixed(2)),
    },
    { where: { id: productId }, transaction }
  );
};

export const listProductReviews = async (productId, query = {}) => {
  const { page, limit, offset } = parsePagination(query);
  const { rows, count } = await Review.findAndCountAll({
    where: { product_id: productId },
    include: [{ model: User, as: 'user', attributes: ['id', 'full_name'] }],
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const upsertReview = async (userId, { product_id, order_id, rating, comment }) => {
  return sequelize.transaction(async (t) => {
    const product = await Product.findByPk(product_id, { transaction: t });
    if (!product) {
      throw new AppError('Không tìm thấy sản phẩm để đánh giá', 404, 'PRODUCT_NOT_FOUND');
    }

    const existing = await Review.findOne({
      where: { user_id: userId, product_id },
      transaction: t,
    });

    let review;
    if (existing) {
      review = await existing.update({ rating, comment, order_id: order_id || existing.order_id }, { transaction: t });
    } else {
      review = await Review.create(
        {
          user_id: userId,
          product_id,
          order_id: order_id || null,
          rating,
          comment: comment || null,
        },
        { transaction: t }
      );
    }

    await recalculateProductRating(product_id, t);

    await UserInteraction.create(
      {
        user_id: userId,
        product_id,
        interaction_type: INTERACTION_TYPES.REVIEW,
        weight: INTERACTION_WEIGHTS.review * (rating / 5),
        metadata: { rating },
      },
      { transaction: t }
    );

    return review;
  });
};

export const deleteReview = async (reviewId, actor) => {
  return sequelize.transaction(async (t) => {
    const review = await Review.findByPk(reviewId, { transaction: t });
    if (!review) {
      throw new AppError('Không tìm thấy đánh giá', 404, 'REVIEW_NOT_FOUND');
    }

    if (actor.role === 'customer' && Number(review.user_id) !== Number(actor.id)) {
      throw new AppError('Bạn không có quyền xóa đánh giá này', 403, 'FORBIDDEN');
    }

    const productId = review.product_id;
    await review.destroy({ transaction: t });
    await recalculateProductRating(productId, t);

    return { deleted: true, id: Number(reviewId) };
  });
};

export default {
  listProductReviews,
  upsertReview,
  deleteReview,
};
