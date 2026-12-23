import { describe, it, expect, beforeEach, mock } from "bun:test";
import { Repository } from "typeorm";
import { zocker } from "zocker";
import { GetProfileByIdHandler } from "../get-profile-by-id.handler";
import { Profile } from "@/database/entities/profile";
import { NotFoundError } from "@/app/errors";
import { profileDto } from "@/app/dtos/profile.dtos";
import { ProfileInteraction, ProfileInteractionType } from "@/database/entities/profile-interaction";
import { idDto } from "@/app/dtos/common.dtos";
import { Post } from "@/database/entities/post";

describe("GetProfileByIdHandler", () => {
    let handler: GetProfileByIdHandler;
    let mockRepository: Repository<Profile>;
    let mockInteractionRepository: Repository<ProfileInteraction>;
    let mockPostRepository: Repository<Post>;

    beforeEach(() => {
        mockRepository = {
            findOneBy: mock(() => Promise.resolve(null)),
        } as any;
        mockInteractionRepository = {
            find: mock(() => Promise.resolve([])),
            count: mock(() => Promise.resolve(0)),
        } as any;
        mockPostRepository = {
            count: mock(() => Promise.resolve(0)),
        } as any;
        handler = new GetProfileByIdHandler(mockRepository, mockInteractionRepository, mockPostRepository);
    });

    it("should return profile when profile exists", async () => {
        // Arrange
        const mockProfileData = zocker(profileDto).generate();
        const mockProfile = mockProfileData as Profile;
        const profileId = mockProfile.id;

        mockRepository.findOneBy = mock(() => Promise.resolve(mockProfile));

        // Act
        const result = await handler.handle({ id: profileId });

        // Assert
        expect(result).toEqual({
            ...profileDto.parse(mockProfile),
            followersCount: 0,
            followingCount: 0,
            postsCount: 0,
            blocksMe: null,
            blocked: null,
            followsMe: null,
            followed: null,
            muted: null
        });
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ id: profileId });
    });

    it("should throw NotFoundError when profile does not exist", async () => {
        // Arrange
        const profileId = zocker(idDto).generate();
        mockRepository.findOneBy = mock(() => Promise.resolve(null));

        // Act & Assert
        expect(handler.handle({ id: profileId })).rejects.toThrow(NotFoundError);
        expect(handler.handle({ id: profileId })).rejects.toThrow(`Profile with id ${profileId} not found`);
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ id: profileId });
    });

    it("should include relationship flags when viewer profile is provided", async () => {
        // Arrange
        const targetProfileData = zocker(profileDto).generate();
        const viewerProfileId = zocker(idDto).generate();

        const targetProfile = targetProfileData as Profile;
        const targetProfileId = targetProfile.id;

        mockRepository.findOneBy = mock(() => Promise.resolve(targetProfile));
        mockInteractionRepository.count = mock()
            .mockResolvedValueOnce(4)
            .mockResolvedValueOnce(2);
        mockPostRepository.count = mock(() => Promise.resolve(7));
        mockInteractionRepository.find = mock().mockResolvedValue([
            {
                interactionType: ProfileInteractionType.Block,
                sourceProfile: { id: targetProfileId },
                targetProfile: { id: viewerProfileId },
            },
            {
                interactionType: ProfileInteractionType.Mute,
                sourceProfile: { id: viewerProfileId },
                targetProfile: { id: targetProfileId },
            },
        ]);

        // Act
        const result = await handler.handle({ id: targetProfileId, viewerProfileId });

        // Assert
        expect(result.id).toBe(targetProfileId);
        expect(result.blocksMe).toBe(true);
        expect(result.blocked).toBe(false);
        expect(result.followsMe).toBe(false);
        expect(result.followed).toBe(false);
        expect(result.muted).toBe(true);
        expect(result.followersCount).toBe(4);
        expect(result.followingCount).toBe(2);
        expect(result.postsCount).toBe(7);
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ id: targetProfileId });
    });
});
