import { describe, expect, it, mock } from "bun:test";
import { postQueryDto } from "@/app/dtos/post.dtos";
import { Post } from "@/database/entities/post";
import { SelectQueryBuilder } from "typeorm";
import { findPosts } from "../post.queries";

function createQueryBuilder() {
    const queryBuilder: any = {};
    for (const method of ["leftJoinAndSelect", "addSelect", "orderBy", "addOrderBy", "andWhere"]) {
        queryBuilder[method] = mock(() => queryBuilder);
    }
    return queryBuilder as SelectQueryBuilder<Post> & Record<string, ReturnType<typeof mock>>;
}

describe("findPosts sorting", () => {
    it("accepts sort and order query parameters", () => {
        expect(postQueryDto.parse({ sort: "likes", order: "ASC" })).toMatchObject({
            sort: "likes",
            order: "ASC",
        });
    });

    it.each([
        ["likes", "ASC", "likes"],
        ["createdAt", "DESC", "post.createdAt"],
    ] as const)("orders by %s %s", (sort, order, column) => {
        const queryBuilder = createQueryBuilder();

        findPosts({ sort, order })(queryBuilder);

        expect(queryBuilder.orderBy).toHaveBeenCalledWith(column, order);
        expect(queryBuilder.addOrderBy).toHaveBeenCalledWith("post.id", order);
    });

    it("uses createdAt DESC by default", () => {
        const queryBuilder = createQueryBuilder();

        findPosts({})(queryBuilder);

        expect(queryBuilder.orderBy).toHaveBeenCalledWith("post.createdAt", "DESC");
        expect(queryBuilder.addOrderBy).toHaveBeenCalledWith("post.id", "DESC");
    });

    it("continues pagination in the selected sort direction", () => {
        const queryBuilder = createQueryBuilder();

        findPosts({ sort: "likes", order: "ASC", cursor: "cursor-id" })(queryBuilder);

        const [where, parameters] = queryBuilder.andWhere.mock.calls[0];
        expect(where).toContain(") > (SELECT COUNT(*)");
        expect(where).toContain("post.id > :cursor");
        expect(parameters).toEqual({ cursor: "cursor-id", cursorLikeType: "like" });
    });
});
