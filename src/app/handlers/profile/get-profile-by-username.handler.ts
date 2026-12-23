import { Repository } from "typeorm";
import { detailedProfileWithStatsDto, DetailedProfileWithStatsDto } from "@/app/dtos/profile.dtos";
import { NotFoundError } from "@/app/errors";
import { appDataSource } from "@/database/data-source";
import { Profile } from "@/database/entities/profile";
import { ProfileInteraction } from "@/database/entities/profile-interaction";
import { Post } from "@/database/entities/post";
import { getProfileCounts } from "./profile-counts";
import { getProfileRelationships } from "./profile-relationships";

export class GetProfileByUsernameHandler {
    constructor(
        private readonly profileRepository: Repository<Profile>,
        private readonly profileInteractionRepository: Repository<ProfileInteraction>,
        private readonly postRepository: Repository<Post>
    ) { }

    static get default() {
        return new GetProfileByUsernameHandler(
            appDataSource.getRepository(Profile),
            appDataSource.getRepository(ProfileInteraction),
            appDataSource.getRepository(Post)
        );
    }

    async handle({ username, viewerProfileId }: { username: string; viewerProfileId?: string | null }): Promise<DetailedProfileWithStatsDto> {
        const profile = await this.profileRepository.findOneBy({ username });

        if (!profile) {
            throw new NotFoundError(`Profile with username ${username} not found`);
        }

        const [counts, relationships] = await Promise.all([
            getProfileCounts(profile.id, this.profileInteractionRepository, this.postRepository),
            getProfileRelationships([profile.id], viewerProfileId, this.profileInteractionRepository)
        ]);
        const profileRelationships = relationships.get(profile.id);
        if (!profileRelationships) {
            throw new Error(`Missing relationships for profile ${profile.id}`);
        }
        return detailedProfileWithStatsDto.parse({ ...profile, ...counts, ...profileRelationships });
    }
}
