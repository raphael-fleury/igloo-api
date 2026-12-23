import { Repository } from "typeorm";
import { detailedProfileWithStatsDto, DetailedProfileWithStatsDto } from "@/app/dtos/profile.dtos";
import { NotFoundError } from "@/app/errors";
import { appDataSource } from "@/database/data-source";
import { Profile } from "@/database/entities/profile";
import { ProfileInteraction } from "@/database/entities/profile-interaction";
import { Post } from "@/database/entities/post";
import { getProfileCounts } from "./profile-counts";
import { getProfileRelationships } from "./profile-relationships";

export class GetProfileByIdHandler {
    constructor(
        private readonly profileRepository: Repository<Profile>,
        private readonly profileInteractionRepository: Repository<ProfileInteraction>,
        private readonly postRepository: Repository<Post>
    ) { }

    static get default() {
        return new GetProfileByIdHandler(
            appDataSource.getRepository(Profile),
            appDataSource.getRepository(ProfileInteraction),
            appDataSource.getRepository(Post)
        );
    }

    async handle({ id, viewerProfileId }: { id: string; viewerProfileId?: string | null }): Promise<DetailedProfileWithStatsDto> {
        const profile = await this.profileRepository.findOneBy({ id });

        if (!profile) {
            throw new NotFoundError(`Profile with id ${id} not found`);
        }

        const [counts, relationships] = await Promise.all([
            getProfileCounts(id, this.profileInteractionRepository, this.postRepository),
            getProfileRelationships([id], viewerProfileId, this.profileInteractionRepository)
        ]);
        const profileRelationships = relationships.get(id);
        if (!profileRelationships) {
            throw new Error(`Missing relationships for profile ${id}`);
        }

        return detailedProfileWithStatsDto.parse({ ...profile, ...counts, ...profileRelationships });
    }
}
