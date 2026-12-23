import { describe, it, expect, beforeEach, mock } from "bun:test";
import { Repository } from "typeorm";
import { zocker } from "zocker";
import { FindProfilesHandler } from "../find-profiles.handler";
import { Profile } from "@/database/entities/profile";
import { profileDto } from "@/app/dtos/profile.dtos";
import { PageQueryDto } from "@/app/dtos/common.dtos";
import { ProfileInteraction, ProfileInteractionType } from "@/database/entities/profile-interaction";

describe("FindProfilesHandler", () => {
    let handler: FindProfilesHandler;
    let mockRepository: Repository<Profile>;
    let mockInteractionRepository: Repository<ProfileInteraction>;
    let mockQueryBuilder: any;

    beforeEach(() => {
        mockQueryBuilder = {
            orderBy: mock(() => mockQueryBuilder),
            take: mock(() => mockQueryBuilder),
            andWhere: mock(() => mockQueryBuilder),
            getMany: mock(() => Promise.resolve([])),
        };
        mockRepository = {
            createQueryBuilder: mock(() => mockQueryBuilder),
        } as any;
        mockInteractionRepository = {
            find: mock(() => Promise.resolve([])),
        } as any;
        handler = new FindProfilesHandler(mockRepository, mockInteractionRepository);
    });

    it("should return paginated profiles", async () => {
        const mockProfile1 = zocker(profileDto).generate();
        const mockProfile2 = zocker(profileDto).generate();
        const mockProfile3 = zocker(profileDto).generate();
        const mockProfiles = [mockProfile1, mockProfile2, mockProfile3] as Profile[];
        mockQueryBuilder.getMany = mock(() => Promise.resolve(mockProfiles));

        const query: PageQueryDto = { limit: 2 };
        const result = await handler.handle(query);

        expect(result.items).toHaveLength(2);
        expect(result.items[0].id).toBe(mockProfile1.id);
        expect(result.items[1].id).toBe(mockProfile2.id);
        expect(result.items[0].blocked).toBeNull();
        expect(result.items[0].blocksMe).toBeNull();
        expect(result.items[0].muted).toBeNull();
        expect(result.items[0].followed).toBeNull();
        expect(result.items[0].followsMe).toBeNull();
        expect(result.count).toBe(2);
        expect(result.hasNextPage).toBeTrue();
        expect(result.nextCursor).toBe(mockProfile2.id);
    });

    it("should include viewer relationships for each listed profile", async () => {
        const viewerProfileId = "viewer";
        const profile = zocker(profileDto).generate() as Profile;
        mockQueryBuilder.getMany = mock(() => Promise.resolve([profile]));
        mockInteractionRepository.find = mock(() => Promise.resolve([
            {
                interactionType: ProfileInteractionType.Follow,
                sourceProfile: { id: viewerProfileId },
                targetProfile: { id: profile.id }
            },
            {
                interactionType: ProfileInteractionType.Block,
                sourceProfile: { id: profile.id },
                targetProfile: { id: viewerProfileId }
            },
            {
                interactionType: ProfileInteractionType.Block,
                sourceProfile: { id: viewerProfileId },
                targetProfile: { id: profile.id }
            },
            {
                interactionType: ProfileInteractionType.Mute,
                sourceProfile: { id: viewerProfileId },
                targetProfile: { id: profile.id }
            },
            {
                interactionType: ProfileInteractionType.Follow,
                sourceProfile: { id: profile.id },
                targetProfile: { id: viewerProfileId }
            }
        ] as ProfileInteraction[]));

        const result = await handler.handle({ viewerProfileId });

        expect(result.items[0].followed).toBe(true);
        expect(result.items[0].blocksMe).toBe(true);
        expect(result.items[0].blocked).toBe(true);
        expect(result.items[0].followsMe).toBe(true);
        expect(result.items[0].muted).toBe(true);
        expect(mockInteractionRepository.find).toHaveBeenCalledWith(expect.objectContaining({
            relations: {
                sourceProfile: true,
                targetProfile: true
            }
        }));
    });

    it("should search display names and usernames by contains", async () => {
        await handler.handle({ search: "alice" });

        expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
            "(profile.displayName ILIKE :search OR profile.username ILIKE :search)",
            { search: "%alice%" }
        );
    });
});
