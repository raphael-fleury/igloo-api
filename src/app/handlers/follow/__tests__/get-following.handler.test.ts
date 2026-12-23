import { describe, it, expect, beforeEach, mock } from "bun:test";
import { Repository } from "typeorm";
import { zocker } from "zocker";
import { GetFollowingHandler } from "../get-following.handler";
import { ProfileInteraction, ProfileInteractionType } from "@/database/entities/profile-interaction";
import { profileDto } from "@/app/dtos/profile.dtos";
import { idDto } from "@/app/dtos/common.dtos";

describe("GetFollowingHandler", () => {
    let handler: GetFollowingHandler;
    let mockProfileInteractionRepository: Repository<ProfileInteraction>;
    let mockQueryBuilder: any;

    beforeEach(() => {
        mockQueryBuilder = {
            leftJoinAndSelect: mock(() => mockQueryBuilder),
            where: mock(() => mockQueryBuilder),
            andWhere: mock(() => mockQueryBuilder),
            orderBy: mock(() => mockQueryBuilder),
            apply: mock((fn: any) => { fn(mockQueryBuilder); return mockQueryBuilder; }),
            take: mock(() => mockQueryBuilder),
            getMany: mock(() => Promise.resolve([])),
        };
        mockProfileInteractionRepository = {
            createQueryBuilder: mock(() => mockQueryBuilder),
            find: mock(() => Promise.resolve([]))
        } as any;

        handler = new GetFollowingHandler(mockProfileInteractionRepository);
    });

    it("should return all profiles being followed successfully", async () => {
        const sourceProfileId = zocker(idDto).generate();
        
        const followed1 = zocker(profileDto).generate();
        const followed2 = zocker(profileDto).generate();

        const follows = [
            {
                id: "follow-id-1",
                sourceProfile: zocker(profileDto).generate(),
                targetProfile: followed1,
                interactionType: ProfileInteractionType.Follow,
                createdAt: new Date("2024-01-01"),
                updatedAt: new Date("2024-01-01")
            } as ProfileInteraction,
            {
                id: "follow-id-2",
                sourceProfile: zocker(profileDto).generate(),
                targetProfile: followed2,
                interactionType: ProfileInteractionType.Follow,
                createdAt: new Date("2024-01-02"),
                updatedAt: new Date("2024-01-02")
            } as ProfileInteraction
        ];

        mockQueryBuilder.getMany = mock(() => Promise.resolve([...follows, { id: "follow-id-3" } as any]));

        const result = await handler.handle({ sourceProfileId, limit: 2 });

        expect(result.items).toHaveLength(2);
        expect(result.count).toBe(2);
        expect(result.items[0].id).toEqual(followed1.id);
        expect(result.items[1].id).toEqual(followed2.id);
        expect(result.items[0].blocked).toBeNull();
        expect(result.items[0].blocksMe).toBeNull();
        expect(result.items[0].muted).toBeNull();
        expect(result.items[0].followed).toBeNull();
        expect(result.items[0].followsMe).toBeNull();
        expect(result.hasNextPage).toBeTrue();
        expect(result.nextCursor).toBe("follow-id-2");
    });

    it("should include relationship flags relative to the viewer", async () => {
        const viewerProfileId = zocker(idDto).generate();
        const followed = zocker(profileDto).generate();
        const source = zocker(profileDto).generate();
        const follows = [{
            id: "follow-id-1",
            sourceProfile: source,
            targetProfile: followed,
            interactionType: ProfileInteractionType.Follow,
            createdAt: new Date("2024-01-01")
        } as ProfileInteraction];
        mockQueryBuilder.getMany = mock(() => Promise.resolve(follows));
        mockProfileInteractionRepository.find = mock(() => Promise.resolve([{
            interactionType: ProfileInteractionType.Block,
            sourceProfile: { id: followed.id },
            targetProfile: { id: viewerProfileId }
        } as ProfileInteraction]));

        const result = await handler.handle({ sourceProfileId: source.id, viewerProfileId });

        expect(result.items[0].blocksMe).toBe(true);
        expect(result.items[0].blocked).toBe(false);
        expect(result.items[0].followed).toBe(false);
        expect(result.items[0].followsMe).toBe(false);
        expect(result.items[0].muted).toBe(false);
    });
});
