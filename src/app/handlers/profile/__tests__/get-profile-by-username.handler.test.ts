import { describe, it, expect, beforeEach, mock } from "bun:test";
import { Repository } from "typeorm";
import { zocker } from "zocker";
import { GetProfileByUsernameHandler } from "../get-profile-by-username.handler";
import { Profile } from "@/database/entities/profile";
import { NotFoundError } from "@/app/errors";
import { profileDto } from "@/app/dtos/profile.dtos";

describe("GetProfileByUsernameHandler", () => {
    let handler: GetProfileByUsernameHandler;
    let mockRepository: Repository<Profile>;

    beforeEach(() => {
        mockRepository = {
            findOneBy: mock(() => Promise.resolve(null)),
        } as any;
        handler = new GetProfileByUsernameHandler(mockRepository);
    });

    it("returns the profile when username exists", async () => {
        const mockProfile = zocker(profileDto).generate() as Profile;
        mockRepository.findOneBy = mock(() => Promise.resolve(mockProfile));

        const result = await handler.handle(mockProfile.username);

        expect(result).toEqual(profileDto.parse(mockProfile));
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ username: mockProfile.username });
    });

    it("throws NotFoundError when username does not exist", async () => {
        const username = "missing_user";

        await expect(handler.handle(username)).rejects.toThrow(NotFoundError);
        await expect(handler.handle(username)).rejects.toThrow(`Profile with username ${username} not found`);
        expect(mockRepository.findOneBy).toHaveBeenCalledWith({ username });
    });
});
