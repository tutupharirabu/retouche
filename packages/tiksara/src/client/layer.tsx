import { h, type VNodeChild } from "vue";

import { PageLayer } from "./dots/page-layer";
import { callSiteKey } from "./overrides/call-sites";
import { Panel, type PanelHandles } from "./panel/panel";
import { PanelBody } from "./panel/panel-body";
import {
  BACK_TO_OVERRIDES_NAME,
  type Crumb,
  PanelHead,
  type Stepper,
} from "./panel/panel-head";
import { PropertyLenses } from "./panel/property-lenses";
import { ViewSwitch } from "./panel/view-switch";
import { PickToggle } from "./picker/pick-toggle";
import { PickerOverlay } from "./picker/picker-overlay";
import { ReleaseTag } from "./release/release-tag";
import { useNewerRelease } from "./release/use-newer-release";
import { type DevRouteState, useDevRoute } from "./route/use-dev-route";
import { OverlayRoot } from "./shell/portal/overlay-root";
import { ShadowPortal } from "./shell/portal/shadow-portal";
import { CONTENT_STYLES } from "./styles/content-styles";
import { DOTS_STYLES } from "./styles/dots-styles";
import { INSPECTOR_STYLES } from "./styles/inspector-styles";
import { NOTES_STYLES } from "./styles/notes-styles";
import { PANEL_STYLES } from "./styles/panel-styles";
import { PICKER_STYLES } from "./styles/picker-styles";
import { SURFACE_STYLES } from "./styles/surface-styles";
import { REDUCED_MOTION_STYLES, TOKEN_STYLES } from "./styles/tokens";
import { DotsToggle, PanelFoot } from "./surface/dock-controls";
import { DockedSurface } from "./surface/docked-surface";
import { findingsFace } from "./surface/findings-face";
import type { GripProps } from "./surface/gestures/use-snap-drag";
import { Toolbar } from "./surface/toolbar";
import { type Dock, useDock } from "./surface/use-dock";
import { type ThemeChoice, useTheme } from "./theme/use-theme";
import { useLayerConfig } from "./use-layer-config";
import { layerKeys } from "./use-layer-keys";
import { type LayerState, useLayerState } from "./use-layer-state";
import { view } from "./view/view";
import { FEEDBACK_RUN_STYLES } from "./voice/feedback-run-styles";
import { VoicePageLayer } from "./voice/page/voice-page-layer";
import { RECORDER_STYLES } from "./voice/recorder-styles";
import { useVoice } from "./voice/use-voice";
import { NextRunTool } from "./voice/view/sent/next-run";
import { voiceCrumb } from "./voice/view/spots/voice-head";
import { VoiceSpotView } from "./voice/view/spots/voice-spot-view";
import type { Voice } from "./voice/voice";
import { VoiceToggle } from "./voice/voice-toggle";

const STYLES = [
  TOKEN_STYLES,
  SURFACE_STYLES,
  PANEL_STYLES,
  CONTENT_STYLES,
  INSPECTOR_STYLES,
  DOTS_STYLES,
  PICKER_STYLES,
  NOTES_STYLES,
  RECORDER_STYLES,
  FEEDBACK_RUN_STYLES,
  REDUCED_MOTION_STYLES,
].join("\n");

function stepperOf(state: LayerState): Stepper | null {
  const { selectedSite, shownSites } = state;
  const index = selectedSite ? shownSites.indexOf(selectedSite) : -1;
  if (index === -1) {
    return null;
  }
  return { index, onStep: state.stepBy, total: shownSites.length };
}

function layerTools(state: LayerState, voice: Voice): VNodeChild {
  const { layerConfig, navigation, picker } = state;
  return (
    <>
      {layerConfig.config === null ? null : (
        <>
          <DotsToggle
            areShown={state.areDotsShown}
            onToggle={state.toggleDots}
          />
          <PickToggle isPicking={picker.isPicking} onToggle={picker.toggle} />
        </>
      )}
      {voice.isOffered ? (
        <VoiceToggle
          isPlaceShown={navigation.isVoice}
          onOpen={navigation.openVoice}
          place="bar"
          voice={voice}
        />
      ) : null}
    </>
  );
}

function layerToolbar(
  grip: GripProps,
  state: LayerState,
  voice: Voice
): VNodeChild {
  const { navigation, selection } = state;
  const resume =
    selection?.kind === "live" ||
    Boolean(navigation.element?.isConnected) ||
    navigation.isVoice;
  return (
    <Toolbar
      grip={grip}
      isOpen={navigation.isOpen}
      onOpen={() => {
        navigation.open({ resume });
      }}
      open={findingsFace({
        findings: state.sites.length + state.corners.length,
        hasConfigError: state.layerConfig.config === null,
      })}
    >
      {layerTools(state, voice)}
    </Toolbar>
  );
}

function overridesCrumb(state: LayerState, update: string | null): Crumb {
  const { layerConfig, navigation, selection } = state;
  const isError = layerConfig.config === null;
  const isNested = selection !== null || navigation.element !== null;
  return {
    back: isNested
      ? { name: BACK_TO_OVERRIDES_NAME, onBack: navigation.back }
      : null,
    isError,
    stepper: stepperOf(state),
    tab: "review",
    title: () => (isError ? "Config error" : "Overrides"),
    tools: isNested ? null : () => <ReleaseTag update={update} />,
  };
}

interface LayerPanelHeadProps {
  route: DevRouteState;
  state: LayerState;
  voice: Voice;
}

const LayerPanelHead = view<LayerPanelHeadProps>(
  "LayerPanelHead",
  { route: null, state: null, voice: null },
  (props) => {
    const update = useNewerRelease(() => props.route.kind === "ready");
    return () => {
      const { state, voice } = props;
      const { navigation } = state;
      return (
        <PanelHead
          crumb={
            navigation.voiceSpot === null
              ? overridesCrumb(state, update.value)
              : voiceCrumb({
                  onBack: navigation.back,
                  onSpot: navigation.showVoiceSpot,
                  spot: navigation.voiceSpot,
                  tool: () => <NextRunTool voice={voice} />,
                  voice,
                })
          }
          onClose={navigation.close}
          start={() =>
            state.layerConfig.config === null ? null : (
              <PickToggle
                isPicking={state.picker.isPicking}
                onToggle={state.picker.toggle}
              />
            )
          }
          tools={() => <ViewSwitch navigation={navigation} voice={voice} />}
        />
      );
    };
  }
);

function layerLenses(state: LayerState): VNodeChild {
  if (state.layerConfig.config === null || state.navigation.isVoice) {
    return null;
  }
  const { navigation } = state;
  return (
    <PropertyLenses
      active={navigation.propertyFilter}
      corners={state.corners.length}
      onFilter={(lens) => {
        if (navigation.placeId === null) {
          navigation.filterProperty(
            lens === navigation.propertyFilter ? null : lens
          );
          return;
        }
        navigation.filterProperty(lens);
        navigation.back();
      }}
      sites={state.sites}
    />
  );
}

function layerFoot(
  dock: Dock,
  state: LayerState,
  theme: ThemeChoice
): VNodeChild {
  return (
    <PanelFoot
      areDotsShown={state.areDotsShown}
      hasConfig={state.layerConfig.config !== null}
      isPinned={dock.isPinned}
      onToggleDots={state.toggleDots}
      onTogglePin={dock.togglePin}
      theme={theme}
    />
  );
}

function layerBody(
  route: DevRouteState,
  state: LayerState,
  voice: Voice
): VNodeChild {
  const { layerConfig, navigation, selectedSite, selection } = state;
  if (navigation.voiceSpot !== null) {
    return (
      <VoiceSpotView
        editor={route.kind === "ready" ? route.status.editor : null}
        onSpot={navigation.showVoiceSpot}
        spot={navigation.voiceSpot}
        voice={voice}
      />
    );
  }
  return (
    <PanelBody
      corners={state.shownCorners}
      element={navigation.element}
      hoveredKey={
        navigation.isOpen && state.hovered ? callSiteKey(state.hovered) : null
      }
      isHolding={state.isHolding}
      isOpen={navigation.isOpen}
      layerConfig={layerConfig}
      onHoldChange={state.setIsHolding}
      onHover={state.setHovered}
      onInspect={navigation.inspectElement}
      onSelect={state.select}
      propertyFilter={navigation.propertyFilter}
      route={route}
      selectedSite={selectedSite}
      selection={selection}
      siteNumbers={state.siteNumbers}
      sites={state.shownSites}
    />
  );
}

interface LayerPanelProps {
  dock: Dock;
  handles: PanelHandles;
  route: DevRouteState;
  state: LayerState;
  theme: ThemeChoice;
  voice: Voice;
}

function layerPanel({
  dock,
  handles,
  route,
  state,
  theme,
  voice,
}: LayerPanelProps): VNodeChild {
  const { navigation, selectedSite, selection } = state;
  const hasPlace =
    selection !== null || navigation.element !== null || navigation.isVoice;
  const foot = () =>
    navigation.isVoice ? null : layerFoot(dock, state, theme);
  return (
    <Panel
      chrome={() => layerLenses(state)}
      foot={foot}
      handles={handles}
      head={() => h(LayerPanelHead, { route, state, voice })}
      move={navigation.lastMove}
      view={{
        instanceId: selectedSite?.lead.id ?? navigation.picked?.id ?? null,
        isOpen: navigation.isOpen,
        isRestored: navigation.isRestored,
        placeId: hasPlace ? navigation.placeId : null,
        propertyFilter: navigation.propertyFilter,
      }}
    >
      {layerBody(route, state, voice)}
    </Panel>
  );
}

interface LayerFrameProps {
  dock: Dock;
  keys: (root: HTMLElement) => () => void;
  route: DevRouteState;
  state: LayerState;
  theme: ThemeChoice;
  voice: Voice;
}

function layerFrame({
  dock,
  keys,
  route,
  state,
  theme,
  voice,
}: LayerFrameProps): VNodeChild {
  const { navigation, selection } = state;
  const isOpen = navigation.isOpen;
  return (
    <ShadowPortal styles={STYLES}>
      <OverlayRoot keys={keys} theme={theme.theme}>
        <PageLayer
          areDotsShown={state.areDotsShown}
          corners={isOpen ? state.shownCorners : state.corners}
          hovered={state.hovered}
          inspected={isOpen ? navigation.element : null}
          instances={state.instances}
          onHover={state.setHovered}
          onInspect={navigation.inspectElement}
          onSelect={state.pressDot}
          selection={isOpen ? selection : null}
          shown={isOpen ? state.shown : state.instances}
          siteNumbers={state.siteNumbers}
        />
        <VoicePageLayer voice={voice} />
        <DockedSurface
          renderBar={(grip) => layerToolbar(grip, state, voice)}
          dock={dock}
          isOpen={isOpen}
          onClose={navigation.close}
          renderPanel={(handles) =>
            layerPanel({ dock, handles, route, state, theme, voice })
          }
        />
        <PickerOverlay dock={dock} isPanelOpen={isOpen} picker={state.picker} />
      </OverlayRoot>
    </ShadowPortal>
  );
}

export interface LayerProps {
  config: unknown;
  rememberDotVisibility?: boolean;
  voice?: boolean;
}

const Layer = view<LayerProps>(
  "Layer",
  { config: null, rememberDotVisibility: null, voice: null },
  (props) => {
    const config = useLayerConfig(() => props);
    const state = useLayerState(
      () => config.value,
      () => ({
        isVoiceOffered: props.voice !== false,
        rememberDotVisibility: props.rememberDotVisibility,
      })
    );
    const [route, refreshRoute] = useDevRoute(() => props.voice !== false);
    const voice = useVoice(() => ({
      components: state.value.picker.components,
      isOffered: props.voice !== false,
      isShown: state.value.navigation.isOpen && state.value.navigation.isVoice,
      refreshRoute,
      route: route.value,
    }));
    const dock = useDock(() => state.value.navigation.isOpen);
    const theme = useTheme();
    const keys = layerKeys(() => state.value);
    return () =>
      layerFrame({
        dock: dock.value,
        keys,
        route: route.value,
        state: state.value,
        theme: theme.value,
        voice: voice.value,
      });
  }
);

export default Layer;
