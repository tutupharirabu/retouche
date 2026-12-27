<script setup lang="ts">
import { twMerge } from "tailwind-merge";

defineOptions({ inheritAttrs: false });
</script>

<template>
  <h1 :class="twMerge('text-5xl font-semibold', $attrs.class as string)">
    <slot />
  </h1>
</template>
