import { TIKSARA_PACKAGE, TIKSARA_VERSION } from "../../protocol";
import { PromptButton } from "../shell/prompt-button";
import { view } from "../view/view";

const RELEASE_NOTES_URL =
  "https://github.com/tutupharirabu/tiksara/releases/tag/v";

function updatePrompt(update: string): string {
  return [
    `Update the ${TIKSARA_PACKAGE} dev dependency of this app from ${TIKSARA_VERSION} to ${update}, with the package manager its lockfile belongs to.`,
    `Read the release notes at ${RELEASE_NOTES_URL}${update} and apply any setup change they list.`,
    "Then restart the dev server so it runs the new version.",
  ].join(" ");
}

interface ReleaseTagProps {
  update: string | null;
}

export const ReleaseTag = view<ReleaseTagProps>(
  "ReleaseTag",
  { update: null },
  (props) => () => {
    const { update } = props;
    return (
      <span class="dt-crumb-tools">
        {update === null ? (
          <span class="dt-version">
            <span class="dt-sr-only">Tiksara </span>v{TIKSARA_VERSION}
          </span>
        ) : (
          <PromptButton
            text={updatePrompt(update)}
            title={`Copy a prompt for your agent: update Tiksara from ${TIKSARA_VERSION} to ${update}`}
          >
            Update to {update}
          </PromptButton>
        )}
      </span>
    );
  }
);
