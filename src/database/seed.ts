import "reflect-metadata";
import { appDataSource } from "./data-source";
import { zocker } from "zocker";
import { Faker, base, en, pt_BR } from '@faker-js/faker';
import { CreateUserDto, UserDto } from "@/app/dtos/user.dtos";
import { CreateUserHandler } from "@/app/handlers/user/create-user.handler";
import { CreatePostDto, MAX_POST_CONTENT_LENGTH, PostDto } from "@/app/dtos/post.dtos";
import { CreatePostHandler } from "@/app/handlers/post/create-post.handler";
import { LikePostHandler } from "@/app/handlers/like/like-post.handler";
import { RepostPostHandler } from "@/app/handlers/repost/repost-post.handler";
import { MuteProfileHandler } from "@/app/handlers/mute/mute-profile.handler";
import { BlockProfileHandler } from "@/app/handlers/block/block-profile.handler";
import { FollowProfileHandler } from "@/app/handlers/follow/follow-profile.handler";
import { ProfileDto, usernameDto } from "@/app/dtos/profile.dtos";
import { UploadAvatarHandler } from "@/app/handlers/profile/upload-avatar.handler";
import { UploadHeaderHandler } from "@/app/handlers/profile/upload-header.handler";

type UserWithProfile = UserDto & { profile: ProfileDto };

const SEED = 12345;
const PASSWORD = "12345678";
const EMAIL_DOMAIN = "igloo.com";

const faker = new Faker({ locale: [en, pt_BR, base], seed: SEED });

async function main() {
    await appDataSource.initialize();

    const users = await createUsersWithProfile();
    const posts = await createPosts(users);

    await createPostInteractions(posts, users);
    await createProfileRelationships(users);

    await appDataSource.destroy();
}

function generateUsername(firstName: string, lastName: string): string {
    const candidates = [
        faker.internet.username({ firstName, lastName }),
        faker.internet.username({ lastName }),
        faker.internet.username({ firstName }),
    ];

    for (const candidate of candidates) {
        const parsed = usernameDto.safeParse(candidate);
        if (parsed.success) {
            return parsed.data;
        }
    }

    return zocker(usernameDto).generate();
}

function createUserWithProfile(): CreateUserDto {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const username = generateUsername(firstName, lastName);

    return {
        phone: faker.phone.number({ style: "international" }),
        email: faker.internet.email({ firstName, lastName, provider: EMAIL_DOMAIN }).toLowerCase(),
        password: PASSWORD,
        profile: {
            username,
            displayName: `${firstName} ${lastName}`,
            bio: faker.person.bio()
        }
    };
}

function createPost(): CreatePostDto {
    return {
        content: faker.lorem.paragraph({ min: 1, max: 3 })?.slice(0, MAX_POST_CONTENT_LENGTH) || ""
    };
}

async function downloadImage(url: string, filename: string) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
    }

    return new File([await response.arrayBuffer()], filename, { type: "image/jpeg" });
}

async function createUsersWithProfile() {
    const userDtos = Array.from({ length: 25 }, createUserWithProfile);
    const users = await Promise.all(
        userDtos.map(async dto => await CreateUserHandler.default.handle(dto))
    );

    const profilesWithoutAvatar = new Set(faker.helpers.arrayElements(users, 2).map(user => user.profile.id));
    const profilesWithoutHeader = new Set(faker.helpers.arrayElements(users, 2).map(user => user.profile.id));

    await Promise.all(users.map(async user => {
        if (!profilesWithoutAvatar.has(user.profile.id)) {
            const avatar = await downloadImage(faker.image.personPortrait(), "avatar.jpg");
            user.profile = await UploadAvatarHandler.default.handle({
                id: user.profile.id,
                data: { avatar }
            });
        }

        if (!profilesWithoutHeader.has(user.profile.id)) {
            const header = await downloadImage(faker.image.urlPicsumPhotos({ width: 1500, height: 500 }), "header.jpg");
            user.profile = await UploadHeaderHandler.default.handle({
                id: user.profile.id,
                data: { header }
            });
        }
    }));

    return users;
}

function getRandom<T>(array: T[]) {
    const index = Math.floor(Math.random() * array.length);
    return array[index];
}

async function createPosts(users: UserWithProfile[]) {
    const posts: PostDto[] = [];
    const postDtos = Array.from({ length: 50 }, createPost);

    for (const dto of postDtos) {
        const user = users[Math.floor(Math.random() * users.length)];
        if (Math.random() < 0.5) {
            dto.repliedPostId = getRandom(posts)?.id || null;
        }
        if (Math.random() < 0.5) {
            dto.quotedPostId = getRandom(posts)?.id || null;
        }
        const created = await CreatePostHandler.default.handle({ data: dto, user, profile: user.profile });
        posts.push(created);
    }

    return posts;
}

async function createPostInteractions(posts: PostDto[], users: UserWithProfile[]) {
    const interactionHandlers = [LikePostHandler, RepostPostHandler];
    for (const handler of interactionHandlers) {
        for (const post of posts) {
            for (const user of users) {
                if (Math.random() < 0.8) continue;
                await handler.default.handle({ postId: post.id, user, profile: user.profile });
            }
        }
    }
}

async function createProfileRelationships(users: UserWithProfile[]) {
    // Block must be the last to prevent error on follow
    const relationshipHandlers = [MuteProfileHandler, FollowProfileHandler, BlockProfileHandler];

    for (const handler of relationshipHandlers) {
        for (const sourceUser of users) {
            for (const targetUser of users) {
                if (sourceUser.id === targetUser.id) continue;
                if (Math.random() < 0.8) continue;
                await handler.default.handle({
                    sourceProfileId: sourceUser.profile.id,
                    targetProfileId: targetUser.profile.id
                });
            }
        }
    }
}

try {
    await main();
    console.log("Seed completed successfully");
}
catch (err) {
    console.error(err);
    try { await appDataSource.destroy(); }
    catch { }
    process.exit(1);
}
