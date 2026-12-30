import { type Ref, type ShallowRef, type VNodeChild, shallowRef } from "vue";

import { onPageLayoutChange } from "../../dots/page-layout";
import { presence } from "../../motion/presence";
import { settledSize } from "../../motion/settled-size";
import { afterRender } from "../../view/after-render";
import { view } from "../../view/view";
import { cardPlacement } from "../aim/card-position";
import { onViewportChange, visibleViewport } from "../aim/visible-viewport";

const FIELD_MAX_HEIGHT = 94;

function fitField(field: HTMLTextAreaElement): void {
  field.style.height = "auto";
  field.style.height = `${Math.min(field.scrollHeight, FIELD_MAX_HEIGHT)}px`;
}

interface CardPlace {
  element: Element;
  layerRef: Readonly<Ref<HTMLElement | null>>;
}

function useCardPlacement(
  element: () => Element,
  layerRef: Readonly<Ref<HTMLElement | null>>
): ShallowRef<HTMLFormElement | null> {
  const formRef = shallowRef<HTMLFormElement | null>(null);
  afterRender(
    () => [element(), layerRef.value] as const,
    ([cardElement, layer]) => {
      const form = formRef.value;
      if (!(form && layer)) {
        return;
      }
      const departs = presence(form);
      const place = () => {
        const { anchor, left, maxHeight, maxWidth, side, top } = cardPlacement(
          cardElement.getBoundingClientRect(),
          visibleViewport(),
          {
            settled: settledSize(form),
            shown: { height: form.offsetHeight, width: form.offsetWidth },
          }
        );
        layer.dataset.anchor = anchor;
        const origin = layer.getBoundingClientRect();
        form.style.maxHeight = `${maxHeight}px`;
        form.style.maxWidth = `${maxWidth}px`;
        form.style.translate = `${left - origin.left}px ${top - origin.top}px`;
        form.dataset.side = side;
      };
      place();
      const resizes =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(place);
      resizes?.observe(form);
      const stopLayout = onPageLayoutChange(place);
      const stopViewport = onViewportChange(place);
      return () => {
        resizes?.disconnect();
        stopLayout();
        stopViewport();
        departs?.();
      };
    }
  );
  return formRef;
}

function useFocusedField(): ShallowRef<HTMLTextAreaElement | null> {
  const fieldRef = shallowRef<HTMLTextAreaElement | null>(null);
  afterRender(
    () => [],
    () => {
      const field = fieldRef.value;
      if (!field) {
        return;
      }
      fitField(field);
      field.focus({ preventScroll: true });
      field.setSelectionRange(field.value.length, field.value.length);
    }
  );
  return fieldRef;
}

interface NoteFieldProps {
  draft: string;
  onDraft: (draft: string) => void;
  onKey: (event: KeyboardEvent) => void;
  placeholder: string;
}

const NoteField = view<NoteFieldProps>(
  "NoteField",
  { draft: null, onDraft: null, onKey: null, placeholder: null },
  (props) => {
    const fieldRef = useFocusedField();
    return () => (
      <textarea
        aria-label="Note"
        class="dt-note-field"
        onInput={(event) => {
          const field = event.currentTarget;
          if (!(field instanceof HTMLTextAreaElement)) {
            return;
          }
          fitField(field);
          props.onDraft(field.value);
        }}
        onKeydown={(event) => {
          props.onKey(event);
        }}
        placeholder={props.placeholder}
        ref={fieldRef}
        rows={1}
        value={props.draft}
      />
    );
  }
);

interface NoteFormProps extends CardPlace, NoteFieldProps {
  actions: () => VNodeChild;
  onSubmit: () => void;
  subject: string;
}

/** A field beside `element` on the page. Slot children go in the sheet under it. */
export const NoteForm = view<NoteFormProps>(
  "NoteForm",
  {
    actions: null,
    draft: null,
    element: null,
    layerRef: null,
    onDraft: null,
    onKey: null,
    onSubmit: null,
    placeholder: null,
    subject: null,
  },
  (props, { slots }) => {
    const formRef = useCardPlacement(() => props.element, props.layerRef);
    return () => (
      <form
        aria-label={`Note on ${props.subject}`}
        class="dt-note"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSubmit();
        }}
        ref={formRef}
      >
        <div class="dt-note-composer glass">
          <NoteField
            draft={props.draft}
            onDraft={props.onDraft}
            onKey={props.onKey}
            placeholder={props.placeholder}
          />
          {props.actions()}
        </div>
        {slots.default?.()}
      </form>
    );
  }
);
