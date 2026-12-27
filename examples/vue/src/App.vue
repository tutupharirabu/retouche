<script setup lang="ts">
import { ref } from "vue";

import PlanCard from "./components/PlanCard.vue";
import Heading from "./components/ui/Heading.vue";
import Text from "./components/ui/Text.vue";

const count = ref(0);
const plans = ["Starter", "Team", "Scale"];
</script>

<template>
  <main class="mx-auto grid max-w-3xl gap-6 p-12">
    <Heading class="text-6xl">Overridden heading</Heading>
    <Heading>Plain heading</Heading>
    <Text style="letter-spacing: 0.08em">Tracked by an inline style.</Text>
    <Text class="mt-4">Only spaced, so it stays silent.</Text>
    <button class="w-fit border p-2" @click="count++">
      Clicked {{ count }}
    </button>
    <div class="grid grid-cols-3 gap-4">
      <PlanCard v-for="plan in plans" :key="plan" :name="plan">
        <Text class="text-xs">Written by the page, in a slot.</Text>
      </PlanCard>
    </div>
  </main>
</template>
