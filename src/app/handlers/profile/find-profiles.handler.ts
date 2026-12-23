import { Repository } from "typeorm";
import { detailedProfileDto, FindProfilesQueryDto, ProfilesPageDto } from "@/app/dtos/profile.dtos";
import { appDataSource } from "@/database/data-source";
import { Profile } from "@/database/entities/profile";
import { CommandHandler } from "@/app/cqrs";
import { ProfileInteraction } from "@/database/entities/profile-interaction";
import { getProfileRelationships } from "./profile-relationships";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

export class FindProfilesHandler implements CommandHandler<FindProfilesQueryDto & { viewerProfileId?: string | null }, ProfilesPageDto> {
    constructor(
        private readonly profileRepository: Repository<Profile>,
        private readonly profileInteractionRepository: Repository<ProfileInteraction>
    ) { }

    static get default() {
        return new FindProfilesHandler(
            appDataSource.getRepository(Profile),
            appDataSource.getRepository(ProfileInteraction)
        );
    }

    async handle(query: FindProfilesQueryDto & { viewerProfileId?: string | null }): Promise<ProfilesPageDto> {
        const pageLimit = Math.min(MAX_LIMIT, query.limit ?? DEFAULT_LIMIT);

        const qb = this.profileRepository
            .createQueryBuilder("profile")
            .orderBy("profile.id", "DESC")
            .take(pageLimit + 1);

        if (query.cursor) {
            qb.andWhere("profile.id < :cursor", { cursor: query.cursor });
        }

        if (query.search) {
            qb.andWhere(
                "(profile.displayName ILIKE :search OR profile.username ILIKE :search)",
                { search: `%${query.search}%` }
            );
        }

        const profiles = await qb.getMany();
        const hasNextPage = profiles.length > pageLimit;

        if (hasNextPage) {
            profiles.pop();
        }

        const relationships = await getProfileRelationships(
            profiles.map(profile => profile.id),
            query.viewerProfileId,
            this.profileInteractionRepository
        );

        return {
            items: profiles.map(profile => {
                const profileRelationships = relationships.get(profile.id);
                if (!profileRelationships) {
                    throw new Error(`Missing relationships for profile ${profile.id}`);
                }
                return detailedProfileDto.parse({ ...profile, ...profileRelationships });
            }),
            count: profiles.length,
            hasNextPage,
            nextCursor: hasNextPage ? profiles[profiles.length - 1].id : undefined
        };
    }
}
