import { QueryBuilder, SelectQueryBuilder } from "typeorm";
import { PostQueryDto } from "@/app/dtos/post.dtos";
import { PageQueryDto } from "@/app/dtos/common.dtos";
import { Post } from "../entities/post";
import { PostInteraction, InteractionType } from "../entities/post-interaction";
import { ProfileInteractionType } from "../entities/profile-interaction";

const postSortColumns = {
    likes: "likes",
    createdAt: "post.createdAt",
} satisfies Record<NonNullable<PostQueryDto["sort"]>, string>;

export function countPostReplies(qb: QueryBuilder<Post>) {
    return qb
        .select("COUNT(*)")
        .from(Post, "p")
        .where("p.replied_post_id = post.id");
}

export function countPostQuotes(qb: QueryBuilder<Post>) {
    return qb
        .select("COUNT(*)")
        .from(Post, "p")
        .where("p.quoted_post_id = post.id");
}

export function countPostLikes(qb: QueryBuilder<Post>) {
    return qb
        .select("COUNT(*)")
        .from(PostInteraction, "i")
        .where("i.post_id = post.id")
        .andWhere("i.interaction_type = :type", { type: InteractionType.Like });
}

export function countPostReposts(qb: QueryBuilder<Post>) {
    return qb
        .select("COUNT(*)")
        .from(PostInteraction, "i")
        .where("i.post_id = post.id")
        .andWhere("i.interaction_type = :type", { type: InteractionType.Repost });
}

// Combines the counts above into a single expression so it can be referenced by alias in ORDER BY
export function trendingScore(qb: QueryBuilder<Post>) {
    return qb
        .select(`
            (SELECT COUNT(*) FROM "posts" "score_replies" WHERE "score_replies"."replied_post_id" = "post"."id") +
            (SELECT COUNT(*) FROM "posts" "score_quotes" WHERE "score_quotes"."quoted_post_id" = "post"."id") +
            (SELECT COUNT(*) FROM "post_interactions" "score_likes" WHERE "score_likes"."post_id" = "post"."id" AND "score_likes"."interaction_type" = '${InteractionType.Like}') +
            (SELECT COUNT(*) FROM "post_interactions" "score_reposts" WHERE "score_reposts"."post_id" = "post"."id" AND "score_reposts"."interaction_type" = '${InteractionType.Repost}')
        `)
        // Needed so the subquery has a valid FROM clause; resolves to the single outer post row
        .from(Post, "score_base")
        .where("score_base.id = post.id");
}

export function findPosts(query: PostQueryDto) {
    return (qb: SelectQueryBuilder<Post>) => {
        const sort = query.sort ?? "createdAt";
        const order = query.order ?? "DESC";
        const queryBuilder = qb
            .leftJoinAndSelect("post.profile", "profile")

            // Replied post + profile
            .leftJoinAndSelect("post.repliedPost", "repliedPost")
            .leftJoinAndSelect("repliedPost.profile", "repliedProfile")

            // Quoted post + profile
            .leftJoinAndSelect("post.quotedPost", "quotedPost")
            .leftJoinAndSelect("quotedPost.profile", "quotedProfile")

            // Mentions
            .leftJoinAndSelect("post.mentions", "mentions")
            .leftJoinAndSelect("mentions.mentionedProfile", "mentionedProfile")

            // Replies & Quotes count
            .addSelect(countPostReplies, "replies")
            .addSelect(countPostQuotes, "quotes")
            .addSelect(countPostLikes, "likes")
            .addSelect(countPostReposts, "reposts")

            .orderBy(postSortColumns[sort], order)
            .addOrderBy("post.id", order);

        if (query.content) {
            qb.andWhere("post.content ILIKE :content", { content: `%${query.content}%` });
        }

        if (query.from) {
            qb.andWhere("profile.username = :from", { from: query.from });
        }

        if (query.since) {
            qb.andWhere("post.created_at >= :since", { since: query.since });
        }

        if (query.until) {
            qb.andWhere("post.created_at <= :until", { until: query.until });
        }

        if (query.repliedPostId) {
            qb.andWhere("repliedPost.id = :repliedPostId", { repliedPostId: query.repliedPostId });
        }

        if (query.repliedProfileUsername) {
            qb.andWhere("repliedProfile.username = :repliedProfileUsername", {
                repliedProfileUsername: query.repliedProfileUsername
            });
        }

        if (query.quotedPostId) {
            qb.andWhere("quotedPost.id = :quotedPostId", { quotedPostId: query.quotedPostId });
        }

        if (query.quotedProfileUsername) {
            qb.andWhere("quotedProfile.username = :quotedProfileUsername", {
                quotedProfileUsername: query.quotedProfileUsername
            });
        }

        if (query.cursor) {
            const comparison = order === "ASC" ? ">" : "<";
            const cursorSortValue = sort === "createdAt"
                ? `(SELECT cursor_post.created_at FROM posts cursor_post WHERE cursor_post.id = :cursor)`
                : `(SELECT COUNT(*) FROM post_interactions cursor_likes WHERE cursor_likes.post_id = :cursor AND cursor_likes.interaction_type = :cursorLikeType)`;
            const currentSortValue = sort === "createdAt"
                ? "post.created_at"
                : `(SELECT COUNT(*) FROM post_interactions current_likes WHERE current_likes.post_id = post.id AND current_likes.interaction_type = :cursorLikeType)`;

            queryBuilder.andWhere(
                `(${currentSortValue} ${comparison} ${cursorSortValue} OR (${currentSortValue} = ${cursorSortValue} AND post.id ${comparison} :cursor))`,
                {
                    cursor: query.cursor,
                    ...(sort === "likes" && { cursorLikeType: InteractionType.Like }),
                }
            );
        }

        return queryBuilder;
    }
}

export function findPostReplies(postId: string, cursor?: string) {
    return (qb: SelectQueryBuilder<Post>) => {
        const queryBuilder = qb
            .leftJoinAndSelect("post.profile", "profile")

            // Quoted post + profile
            .leftJoinAndSelect("post.quotedPost", "quotedPost")
            .leftJoinAndSelect("quotedPost.profile", "quotedProfile")

            // Mentions
            .leftJoinAndSelect("post.mentions", "mentions")
            .leftJoinAndSelect("mentions.mentionedProfile", "mentionedProfile")

            // Replies & Quotes count
            .addSelect(countPostReplies, "replies")
            .addSelect(countPostQuotes, "quotes")
            .addSelect(countPostLikes, "likes")
            .addSelect(countPostReposts, "reposts")

            .where("post.replied_post_id = :postId", { postId })

            .orderBy("post.id", "DESC");

        if (cursor) {
            qb.andWhere("post.id < :cursor", { cursor });
        }

        return queryBuilder;
    }
}

export function findPostQuotes(postId: string, query: PageQueryDto) {
    return (qb: SelectQueryBuilder<Post>) => {
        const queryBuilder = qb
            .leftJoinAndSelect("post.profile", "profile")

            // Replied post + profile
            .leftJoinAndSelect("post.repliedPost", "repliedPost")
            .leftJoinAndSelect("repliedPost.profile", "repliedProfile")

            // Mentions
            .leftJoinAndSelect("post.mentions", "mentions")
            .leftJoinAndSelect("mentions.mentionedProfile", "mentionedProfile")

            // Replies & Quotes count
            .addSelect(countPostReplies, "replies")
            .addSelect(countPostQuotes, "quotes")
            .addSelect(countPostLikes, "likes")
            .addSelect(countPostReposts, "reposts")

            .where("post.quoted_post_id = :postId", { postId })
            .orderBy("post.id", "DESC");

        if (query.cursor) {
            queryBuilder.andWhere("post.id < :cursor", { cursor: query.cursor });
        }

        return queryBuilder;
    };
}

export function getPostById(id: string) {
    return (qb: SelectQueryBuilder<Post>) => {
        return qb
            .leftJoinAndSelect("post.profile", "profile")

            // Replied post + profile
            .leftJoinAndSelect("post.repliedPost", "repliedPost")
            .leftJoinAndSelect("repliedPost.profile", "repliedProfile")

            // Quoted post + profile
            .leftJoinAndSelect("post.quotedPost", "quotedPost")
            .leftJoinAndSelect("quotedPost.profile", "quotedProfile")

            // Mentions
            .leftJoinAndSelect("post.mentions", "mentions")
            .leftJoinAndSelect("mentions.mentionedProfile", "mentionedProfile")

            // Replies & Quotes count
            .addSelect(countPostReplies, "replies")
            .addSelect(countPostQuotes, "quotes")
            .addSelect(countPostLikes, "likes")
            .addSelect(countPostReposts, "reposts")

            .where("post.id = :id", { id })

            .groupBy("post.id")
            .addGroupBy("profile.id")
            .addGroupBy("repliedPost.id")
            .addGroupBy("repliedProfile.id")
            .addGroupBy("quotedPost.id")
            .addGroupBy("quotedProfile.id")
            .addGroupBy("mentions.id")
            .addGroupBy("mentionedProfile.id");
    }
}

export function findFollowingFeed(profileId: string, query: PageQueryDto) {
    return (qb: SelectQueryBuilder<Post>) => {
        const queryBuilder = qb
            .leftJoinAndSelect("post.profile", "profile")
            .leftJoinAndSelect("post.repliedPost", "repliedPost")
            .leftJoinAndSelect("repliedPost.profile", "repliedProfile")
            .leftJoinAndSelect("post.quotedPost", "quotedPost")
            .leftJoinAndSelect("quotedPost.profile", "quotedProfile")

            // Mentions
            .leftJoinAndSelect("post.mentions", "mentions")
            .leftJoinAndSelect("mentions.mentionedProfile", "mentionedProfile")

            .addSelect(countPostReplies, "replies")
            .addSelect(countPostQuotes, "quotes")
            .addSelect(countPostLikes, "likes")
            .addSelect(countPostReposts, "reposts")
            .where(`
                profile.id IN (
                    SELECT pi.target_profile_id
                    FROM profile_interactions pi
                    WHERE pi.source_profile_id = :profileId
                      AND pi.interaction_type = :follow
                )
            `, { profileId, follow: ProfileInteractionType.Follow })
            .orderBy("post.id", "DESC");

        if (query.cursor) {
            queryBuilder.andWhere("post.id < :cursor", { cursor: query.cursor });
        }

        return queryBuilder;
    }
}

export function findTrendingFeed(query: PageQueryDto) {
    return (qb: SelectQueryBuilder<Post>) => {
        const queryBuilder = qb
            .leftJoinAndSelect("post.profile", "profile")
            .leftJoinAndSelect("post.repliedPost", "repliedPost")
            .leftJoinAndSelect("repliedPost.profile", "repliedProfile")
            .leftJoinAndSelect("post.quotedPost", "quotedPost")
            .leftJoinAndSelect("quotedPost.profile", "quotedProfile")

            // Mentions
            .leftJoinAndSelect("post.mentions", "mentions")
            .leftJoinAndSelect("mentions.mentionedProfile", "mentionedProfile")

            .addSelect(countPostReplies, "replies")
            .addSelect(countPostQuotes, "quotes")
            .addSelect(countPostLikes, "likes")
            .addSelect(countPostReposts, "reposts")
            .addSelect(trendingScore, "score")
            .orderBy("score", "DESC")
            .addOrderBy("post.id", "DESC");

        if (query.cursor) {
            queryBuilder.andWhere("post.id < :cursor", { cursor: query.cursor });
        }

        return queryBuilder;
    }
}
