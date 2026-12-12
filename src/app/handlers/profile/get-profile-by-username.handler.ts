import { Repository } from "typeorm";
import { profileDto, ProfileDto } from "@/app/dtos/profile.dtos";
import { NotFoundError } from "@/app/errors";
import { appDataSource } from "@/database/data-source";
import { Profile } from "@/database/entities/profile";

export class GetProfileByUsernameHandler {
    constructor(private readonly profileRepository: Repository<Profile>) { }

    static get default() {
        return new GetProfileByUsernameHandler(appDataSource.getRepository(Profile));
    }

    async handle(username: string): Promise<ProfileDto> {
        const profile = await this.profileRepository.findOneBy({ username });

        if (!profile) {
            throw new NotFoundError(`Profile with username ${username} not found`);
        }

        return profileDto.parse(profile);
    }
}
