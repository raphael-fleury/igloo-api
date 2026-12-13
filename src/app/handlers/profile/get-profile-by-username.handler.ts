import { Repository } from "typeorm";
import { profileWithStatsDto, ProfileWithStatsDto } from "@/app/dtos/profile.dtos";
import { NotFoundError } from "@/app/errors";
import { appDataSource } from "@/database/data-source";
import { Profile } from "@/database/entities/profile";
import { ProfileInteraction } from "@/database/entities/profile-interaction";
import { Post } from "@/database/entities/post";
import { getProfileCounts } from "./profile-counts";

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

    async handle(username: string): Promise<ProfileWithStatsDto> {
        const profile = await this.profileRepository.findOneBy({ username });

        if (!profile) {
            throw new NotFoundError(`Profile with username ${username} not found`);
        }

        const counts = await getProfileCounts(
            profile.id,
            this.profileInteractionRepository,
            this.postRepository
        );
        return profileWithStatsDto.parse({ ...profile, ...counts });
    }
}
