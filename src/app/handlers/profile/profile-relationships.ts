import { In, Repository } from "typeorm";
import { ProfileInteraction, ProfileInteractionType } from "@/database/entities/profile-interaction";

export type ProfileRelationships = {
    blocksMe: boolean | null;
    blocked: boolean | null;
    followsMe: boolean | null;
    followed: boolean | null;
    muted: boolean | null;
};

const emptyRelationships = (): ProfileRelationships => ({
    blocksMe: null,
    blocked: null,
    followsMe: null,
    followed: null,
    muted: null
});

export async function getProfileRelationships(
    profileIds: string[],
    viewerProfileId: string | null | undefined,
    profileInteractionRepository: Repository<ProfileInteraction>
): Promise<Map<string, ProfileRelationships>> {
    const relationships = new Map(
        profileIds.map(profileId => [
            profileId,
            viewerProfileId ? {
                blocksMe: false,
                blocked: false,
                followsMe: false,
                followed: false,
                muted: false
            } : emptyRelationships()
        ])
    );

    if (!viewerProfileId || profileIds.length === 0) {
        return relationships;
    }

    const interactions = await profileInteractionRepository.find({
        select: ["interactionType", "sourceProfile", "targetProfile"],
        relations: {
            sourceProfile: true,
            targetProfile: true
        },
        where: [
            { sourceProfile: { id: viewerProfileId }, targetProfile: { id: In(profileIds) } },
            { sourceProfile: { id: In(profileIds) }, targetProfile: { id: viewerProfileId } }
        ]
    });

    for (const interaction of interactions) {
        const sourceProfileId = interaction.sourceProfile.id;
        const targetProfileId = interaction.targetProfile.id;
        const isFromViewer = sourceProfileId === viewerProfileId;
        const profileId = isFromViewer ? targetProfileId : sourceProfileId;
        const profileRelationships = relationships.get(profileId);

        if (!profileRelationships) {
            continue;
        }

        if (interaction.interactionType === ProfileInteractionType.Block) {
            if (isFromViewer) {
                profileRelationships.blocked = true;
            } else {
                profileRelationships.blocksMe = true;
            }
        } else if (interaction.interactionType === ProfileInteractionType.Follow) {
            if (isFromViewer) {
                profileRelationships.followed = true;
            } else {
                profileRelationships.followsMe = true;
            }
        } else if (interaction.interactionType === ProfileInteractionType.Mute && isFromViewer) {
            profileRelationships.muted = true;
        }
    }

    return relationships;
}
