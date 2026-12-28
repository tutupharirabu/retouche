import { shallowRef } from "vue";

import { locationText } from "../../../../element-markdown";
import {
  type EditorId,
  elementSite,
  type VoiceMoment,
} from "../../../../protocol";
import { siteEditorUrl } from "../../../code/editor-url";
import { view } from "../../../view/view";
import { planFigure, type ShotSize } from "../figure/figure-geometry";
import { PointedElement } from "../figure/pointed-element";
import { ShotViewer } from "../figure/shot-viewer";
import { type ShotSource, useShot } from "../figure/use-shot";

export const POINTED_NAME = "Pointed at";

interface ShotAttachmentProps {
  moment: VoiceMoment;
  shot: ShotSize;
  title: string | undefined;
  url: string;
}

const ShotAttachment = view<ShotAttachmentProps>(
  "ShotAttachment",
  { moment: null, shot: null, title: null, url: null },
  (props) => {
    const buttonRef = shallowRef<HTMLElement | null>(null);
    const isZoomed = shallowRef(false);
    return () => {
      const { moment, shot, title, url } = props;
      return (
        <>
          <button
            aria-haspopup="dialog"
            class="dt-voice-attachment"
            onClick={() => {
              isZoomed.value = true;
            }}
            ref={buttonRef}
            title={title}
            type="button"
          >
            <PointedElement moment={moment} shot={shot} url={url} />
            <span class="dt-sr-only">, open the screenshot</span>
          </button>
          {isZoomed.value && (
            <ShotViewer
              figure={{
                plan: planFigure({ moment, seed: moment.id, shot }),
                shot,
                url,
              }}
              onClosed={() => {
                isZoomed.value = false;
              }}
              source={buttonRef}
            />
          )}
        </>
      );
    };
  }
);

interface AttachmentProps {
  editor: EditorId | null;
  moment: VoiceMoment;
  shots: ShotSource;
}

// With a known editor a chip opens its call site there, as the outline on a feedback's picture does. Without one it opens its screenshot.
const Attachment = view<AttachmentProps>(
  "Attachment",
  { editor: null, moment: null, shots: null },
  (props) => {
    const shown = useShot(
      () => props.shots,
      () => props.moment.shotId
    );
    return () => {
      const { editor, moment } = props;
      const { shot, url } = shown.value;
      const site = elementSite(moment.element);
      const href = siteEditorUrl(editor, site);
      const title = locationText(site) ?? undefined;
      if (href === null && shot !== undefined && url !== undefined) {
        return (
          <ShotAttachment moment={moment} shot={shot} title={title} url={url} />
        );
      }
      const Chip = href === null ? "span" : "a";
      return (
        <Chip
          class="dt-voice-attachment"
          href={href ?? undefined}
          title={title}
        >
          <PointedElement moment={moment} shot={shot} url={url} />
        </Chip>
      );
    };
  }
);

interface PointedAttachmentsProps {
  editor: EditorId | null;
  moments: VoiceMoment[];
  shots: ShotSource;
}

export const PointedAttachments = view<PointedAttachmentsProps>(
  "PointedAttachments",
  { editor: null, moments: null, shots: null },
  (props) => () => {
    const { editor, moments, shots } = props;
    if (moments.length === 0) {
      return null;
    }
    return (
      <ul aria-label={POINTED_NAME} class="dt-voice-attachments">
        {moments.map((moment) => (
          <li key={moment.id}>
            <Attachment editor={editor} moment={moment} shots={shots} />
          </li>
        ))}
      </ul>
    );
  }
);
