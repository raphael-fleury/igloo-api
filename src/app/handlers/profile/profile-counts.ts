import { Repository } from "typeorm";
import { Post } from "@/database/entities/post";
import { ProfileInteraction, ProfileInteractionType } from "@/database/entities/profile-interaction";

export async function getProfileCounts(
    profileId: string,
    profileInteractionRepository: Repository<ProfileInteraction>,
    postRepository: Repository<Post>
) {
    const [followersCount, followingCount, postsCount] = await Promise.all([
        profileInteractionRepository.count({
            where: {
                targetProfile: { id: profileId },
                interactionType: ProfileInteractionType.Follow
            }
        }),
        profileInteractionRepository.count({
            where: {
                sourceProfile: { id: profileId },
                interactionType: ProfileInteractionType.Follow
            }
        }),
        postRepository.count({
            where: { profile: { id: profileId } }
        })
    ]);

    return { followersCount, followingCount, postsCount };
}
