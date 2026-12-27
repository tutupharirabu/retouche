<script setup lang="ts">
import Text from "./ui/Text.vue";

defineProps<{ name: string }>();
</script>

<template>
  <section class="rounded-2xl border border-neutral-300 p-2">
    <Text class="font-bold">{{ name }}</Text>
    <slot />
    <button class="mt-4 w-full rounded-2xl bg-neutral-900 p-3 text-white">
      Choose
    </button>
  </section>
</template>
