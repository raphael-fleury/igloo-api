import z from "zod";
import Elysia from "elysia";
import { requireProfileMiddleware } from "../middlewares/require-profile.middleware";
import { onErrorMiddleware } from "../middlewares/on-error.middleware";
import { optionalAuthMiddleware } from "../middlewares/auth.middleware";
import { CommandBus } from "@/app/cqrs/command-bus";
import { idQueryDto, pageQueryDto } from "@/app/dtos/common.dtos";
import { detailedProfileWithStatsDto, findProfilesQueryDto, followsDto, profilesPageDto, usernameParamDto } from "@/app/dtos/profile.dtos";

const getDefaultProps = () => ({
    bus: CommandBus.default
})

export const profileController = ({ bus } = getDefaultProps()) =>
    new Elysia({ prefix: "/profiles" })
        .use(onErrorMiddleware)
        .guard({
            detail: { tags: ['Profiles'] }
        })
        .model({
            ProfileWithStats: detailedProfileWithStatsDto,
            ProfilesPage: profilesPageDto,
            PageQuery: pageQueryDto,
            FollowsPage: followsDto,
            NoContent: z.never()
        })

        .group('', app => app
            .use(optionalAuthMiddleware)
            .get('/:id', async ({ params, profile }) => {
                return await bus.execute("getProfileById", { id: params.id, viewerProfileId: profile?.id });
            }, {
                detail: {
                    operationId: "getProfileById",
                    summary: "Get profile by ID (public)"
                },
                params: idQueryDto,
                response: {
                    200: 'ProfileWithStats',
                    404: 'NotFoundError'
                }
            })

            .get('/username/:username', async ({ params, profile }) => {
                return await bus.execute("getProfileByUsername", { username: params.username, viewerProfileId: profile?.id });
            }, {
                detail: {
                    operationId: "getProfileByUsername",
                    summary: "Get profile by username (public)"
                },
                params: usernameParamDto,
                response: {
                    200: 'ProfileWithStats',
                    404: 'NotFoundError'
                }
            })
        )

        .group('', app => app
            .use(requireProfileMiddleware)
            .get('/', async ({ query, profile }) => {
                return await bus.execute("findProfiles", { ...query, viewerProfileId: profile.id });
            }, {
                detail: {
                    operationId: "findProfiles",
                    summary: "Find profiles"
                },
                query: findProfilesQueryDto,
                response: {
                    200: 'ProfilesPage',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })
        )

        .group('/:id', (app) => app
            .use(requireProfileMiddleware)
            .get('/followers', async ({ params, query, profile }) => {
                return await bus.execute("getFollowers", {
                    targetProfileId: params.id,
                    viewerProfileId: profile.id,
                    ...query
                });
            }, {
                detail: {
                    operationId: "getProfileFollowers",
                    summary: "Get followers of a profile"
                },
                params: idQueryDto,
                query: pageQueryDto,
                response: {
                    200: 'FollowsPage',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError',
                    404: 'NotFoundError'
                }
            })

            .get('/following', async ({ params, query, profile }) => {
                return await bus.execute("getFollowing", {
                    sourceProfileId: params.id,
                    viewerProfileId: profile.id,
                    ...query
                });
            }, {
                detail: {
                    operationId: "getProfileFollowing",
                    summary: "Get all profiles followed by this one"
                },
                params: idQueryDto,
                query: pageQueryDto,
                response: {
                    200: 'FollowsPage',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError',
                    404: 'NotFoundError'
                }
            })

            .post('/block', async ({ profile, params, set }) => {
                await bus.execute("blockProfile", { sourceProfileId: profile.id, targetProfileId: params.id });
                set.status = 204;
            }, {
                detail: {
                    operationId: "blockProfile",
                    summary: "Block a profile"
                },
                params: idQueryDto,
                response: {
                    204: 'NoContent',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })

            .delete('/block', async ({ profile, params, set }) => {
                await bus.execute("unblockProfile", { sourceProfileId: profile.id, targetProfileId: params.id });
                set.status = 204;
            }, {
                detail: {
                    operationId: "unblockProfile",
                    summary: "Unblock a profile"
                },
                params: idQueryDto,
                response: {
                    204: 'NoContent',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })

            .post('/mute', async ({ profile, params, set }) => {
                await bus.execute("muteProfile", {
                    sourceProfileId: profile.id,
                    targetProfileId: params.id
                });
                set.status = 204;
            }, {
                detail: {
                    operationId: "muteProfile",
                    summary: "Mute a profile"
                },
                params: idQueryDto,
                response: {
                    204: 'NoContent',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })

            .delete('/mute', async ({ profile, params, set }) => {
                await bus.execute("unmuteProfile", {
                    sourceProfileId: profile.id,
                    targetProfileId: params.id
                });
                set.status = 204;
            }, {
                detail: {
                    operationId: "unmuteProfile",
                    summary: "Unmute a profile"
                },
                params: idQueryDto,
                response: {
                    204: 'NoContent',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })

            .post('/follow', async ({ profile, params, set }) => {
                await bus.execute("followProfile", {
                    sourceProfileId: profile.id,
                    targetProfileId: params.id
                });
                set.status = 204;
            }, {
                detail: {
                    operationId: "followProfile",
                    summary: "Follow a profile"
                },
                params: idQueryDto,
                response: {
                    204: 'NoContent',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })

            .delete('/follow', async ({ profile, params, set }) => {
                await bus.execute("unfollowProfile", {
                    sourceProfileId: profile.id,
                    targetProfileId: params.id
                });
                set.status = 204;
            }, {
                detail: {
                    operationId: "unfollowProfile",
                    summary: "Unfollow a profile"
                },
                params: idQueryDto,
                response: {
                    204: 'NoContent',
                    401: 'UnauthorizedError',
                    403: 'ForbiddenError'
                }
            })
        );
