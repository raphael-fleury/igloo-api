import z from "zod";
import { dateDto, idDto, pageDto, pageQueryDto } from "./common.dtos";

export const findProfilesQueryDto = pageQueryDto.extend({
    search: z.string().optional()
});

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 15;
export const DISPLAYNAME_MAX_LENGTH = 50;
export const BIO_MAX_LENGTH = 160;

const usernameRegex = new RegExp(String.raw`^\w{${USERNAME_MIN_LENGTH},${USERNAME_MAX_LENGTH}}$`);

export const usernameDto = z.string().regex(usernameRegex);
export const usernameParamDto = z.object({
    username: usernameDto
});

const avatarFileDto = z.file()
    .max(3 * 1024 * 1024)
    .mime(["image/jpeg", "image/png", "image/webp"]);

const headerFileDto = z.file()
    .max(5 * 1024 * 1024)
    .mime(["image/jpeg", "image/png", "image/webp"]);

export const uploadAvatarDto = z.object({
    avatar: avatarFileDto
});

export const deleteAvatarDto = z.object({
    message: z.string()
});

export const uploadHeaderDto = z.object({
    header: headerFileDto
});

export const deleteHeaderDto = z.object({
    message: z.string()
});

export const createProfileDto = z.object({
    username: z.string().regex(usernameRegex),
    displayName: z.string().max(DISPLAYNAME_MAX_LENGTH),
    bio: z.string().max(BIO_MAX_LENGTH),
});

export const updateProfileDto = createProfileDto.partial();

export const profileDto = createProfileDto.extend({
    id: idDto,
    createdAt: dateDto,
    updatedAt: dateDto,
    avatarPath: z.string().nullish(),
    headerPath: z.string().nullish()
});

export const profileWithStatsDto = profileDto.extend({
    followersCount: z.number().int(),
    followingCount: z.number().int(),
    postsCount: z.number().int()
});

export const profileRelationshipsDto = z.object({
    blocksMe: z.boolean().nullable(),
    blocked: z.boolean().nullable(),
    followsMe: z.boolean().nullable(),
    followed: z.boolean().nullable(),
    muted: z.boolean().nullable()
});

export const detailedProfileDto = profileDto.extend(profileRelationshipsDto.shape);

export const detailedProfileWithStatsDto = profileWithStatsDto.extend(profileRelationshipsDto.shape);

export const blockedProfilesDto = pageDto.extend({
    items: z.array(profileDto.extend({
        blockedAt: dateDto
    }))
});

export const followsDto = pageDto.extend({
    items: z.array(detailedProfileDto.extend({
        followedAt: dateDto
    }))
});

export const mutedProfilesDto = pageDto.extend({
    items: z.array(profileDto.extend({
        mutedAt: dateDto
    }))
});

export const likesDto = pageDto.extend({
    items: z.array(profileDto.extend({
        likedAt: dateDto
    }))
});

export const repostsDto = pageDto.extend({
    items: z.array(profileDto.extend({
        repostedAt: dateDto
    }))
});

export const profilesPageDto = pageDto.extend({
    items: z.array(detailedProfileDto),
});

export type CreateProfileDto = z.infer<typeof createProfileDto>;
export type UpdateProfileDto = z.infer<typeof updateProfileDto>;
export type ProfileDto = z.infer<typeof profileDto>;
export type ProfileWithStatsDto = z.infer<typeof profileWithStatsDto>;
export type DetailedProfileDto = z.infer<typeof detailedProfileDto>;
export type DetailedProfileWithStatsDto = z.infer<typeof detailedProfileWithStatsDto>;
export type BlockedProfilesDto = z.infer<typeof blockedProfilesDto>;
export type FollowsDto = z.infer<typeof followsDto>;
export type MutedProfilesDto = z.infer<typeof mutedProfilesDto>;
export type LikesDto = z.infer<typeof likesDto>;
export type RepostsDto = z.infer<typeof repostsDto>;
export type ProfilesPageDto = z.infer<typeof profilesPageDto>;
export type FindProfilesQueryDto = z.infer<typeof findProfilesQueryDto>;
export type UploadAvatarDto = z.infer<typeof uploadAvatarDto>;
export type DeleteAvatarDto = z.infer<typeof deleteAvatarDto>;
export type UploadHeaderDto = z.infer<typeof uploadHeaderDto>;
export type DeleteHeaderDto = z.infer<typeof deleteHeaderDto>;
