import {
  type ComponentObjectPropsOptions,
  defineComponent,
  type DefineSetupFnComponent,
  type RenderFunction,
  type SetupContext,
} from "vue";

/** Every prop of `Props`, optional ones included: Vue only hands over the props a component declares. */
type PropKeys<Props> = { [Key in keyof Props]-?: null };

/** A component of the overlay. `setup` runs once; the function it returns draws, and runs again when what it reads changes. */
export function view<Props extends Record<string, unknown> | object>(
  name: string,
  props: ComponentObjectPropsOptions<Props> & PropKeys<Props>,
  setup: (props: Props, context: SetupContext) => RenderFunction
): DefineSetupFnComponent<Props> {
  return defineComponent<Props>(setup, { name, props });
}
