import { describe, it, expect, beforeEach, mock } from "bun:test";
import { Repository } from "typeorm";
import { zocker } from "zocker";
import { GetProfileByUsernameHandler } from "../get-profile-by-username.handler";
import { Profile } from "@/database/entities/profile";
import { NotFoundError } from "@/app/errors";
import { profileDto } from "@/app/dtos/profile.dtos";
import { ProfileInteraction } from "@/database/entities/profile-interaction";
import { Post } from "@/database/entities/post";

describe("GetProfileByUsernameHandler", () => {
    let handler: GetProfileByUsernameHandler;
    let mockRepository: Repository<Profile>;
    let mockInteractionRepository: Repository<ProfileInteraction>;
    let mockPostRepository: Repository<Post>;

    beforeEach(() => {
        mockRepository = {
            findOneBy: mock(() => Promise.resolve(null)),
        } as any;
        mockInteractionRepository = {
            count: mock(() => Promise.resolve(0)),
            find: mock(() => Promise.resolve([])),
        } as any;
        mockPostRepository = {
            count: mock(() => Promise.resolve(0)),
        } as any;
        handler = new GetProfileByUsernameHandler(mockRepository, mockInteractionRepository, mockPostRepository);
    });

    it("returns the profile when username exists", async () => {
        const mockProfile = zocker(profileDto).generate() as Profile;
        mockRepository.findOneBy = mock(() => Promise.resolve(mockProfile));
        mockInteractionRepository.count = mock()
            .mockResolvedValueOnce(3)
            .mockResolvedValueOnce(5);
        mockPostRepository.count = mock(() => Promise.resolve(8));

        const result = await handler.handle({ username: mockProfile.username });

        expect(result).toEqual({
            ...profileDto.parse(mockProfile),
            followersCount: 3,
            followingCount: 5,
            postsCount: 8,
            blocksMe: null,
            blocked: null,
            followsMe: null,
            followed: null,
            muted: null
        });
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ username: mockProfile.username });
    });

    it("throws NotFoundError when username does not exist", async () => {
        const username = "missing_user";

        await expect(handler.handle({ username })).rejects.toThrow(NotFoundError);
        await expect(handler.handle({ username })).rejects.toThrow(`Profile with username ${username} not found`);
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ username });
    });
});
