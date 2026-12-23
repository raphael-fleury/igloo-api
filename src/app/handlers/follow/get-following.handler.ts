import { Repository } from "typeorm";
import { appDataSource } from "@/database/data-source";
import { ProfileInteraction, ProfileInteractionType } from "@/database/entities/profile-interaction";
import { profileDto, FollowsDto } from "@/app/dtos/profile.dtos";
import { CommandHandler } from "@/app/cqrs";
import { SourceProfileDto } from "@/app/dtos/post-interaction.dto";
import { getProfileRelationships } from "@/app/handlers/profile/profile-relationships";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

type GetFollowingQuery = SourceProfileDto & { viewerProfileId?: string | null };

export class GetFollowingHandler implements CommandHandler<GetFollowingQuery, FollowsDto> {
    constructor(private readonly profileInteractionRepository: Repository<ProfileInteraction>) { }

    static get default() {
        return new GetFollowingHandler(appDataSource.getRepository(ProfileInteraction));
    }

    async handle({ sourceProfileId, viewerProfileId, cursor, limit }: GetFollowingQuery) {
        const pageLimit = Math.min(MAX_LIMIT, limit ?? DEFAULT_LIMIT);

        const qb = this.profileInteractionRepository
            .createQueryBuilder("interaction")
            .leftJoinAndSelect("interaction.targetProfile", "profile")
            .where("interaction.sourceProfile.id = :sourceProfileId", { sourceProfileId })
            .andWhere("interaction.interactionType = :type", { type: ProfileInteractionType.Follow })
            .orderBy("interaction.id", "DESC")
            .take(pageLimit + 1);

        if (cursor) {
            qb.andWhere("interaction.id < :cursor", { cursor });
        }

        const follows = await qb.getMany();
        const hasNextPage = follows.length > pageLimit;

        if (hasNextPage) {
            follows.pop();
        }

        const relationships = await getProfileRelationships(
            follows.map(follow => follow.targetProfile.id),
            viewerProfileId,
            this.profileInteractionRepository
        );

        return {
            items: follows.map(follow => {
                const profile = follow.targetProfile;
                const profileRelationships = relationships.get(profile.id);
                if (!profileRelationships) {
                    throw new Error(`Missing relationships for profile ${profile.id}`);
                }
                return {
                    ...profileDto.parse(profile),
                    ...profileRelationships,
                    followedAt: follow.createdAt
                };
            }),
            count: follows.length,
            hasNextPage,
            nextCursor: hasNextPage ? follows[follows.length - 1].id : undefined
        };
    }
}
