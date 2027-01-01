<template>
  <div ref="listRef" class="flex-1 px-2 overflow-auto bg-[#191E24]">
    <div v-for="rate in rates" :key="rate.key" class="flex w-full justify-between items-center border-b py-3 relative
         hover:bg-base-300 transition-colors duration-200 cursor-pointer">
      <div class="flex space-x-4 ps-3">
        <!-- 20251101 修正手機無法上下捲動 加上drag-handle -->
        <div class="drag-handle cursor-move flex items-center">
          <!-- tabler icons -->
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
            class="icon icon-tabler icons-tabler-outline icon-tabler-grip-vertical">
            <path stroke="none" d="M0 0h24v24H0z" fill="none" />
            <path d="M9 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
            <path d="M9 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
            <path d="M9 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
            <path d="M15 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
            <path d="M15 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
            <path d="M15 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
          </svg>
        </div>
        <img :src="getFlagSrc(rate.key)" :alt="rate.key" class="w-[32px] h-[32px]">
        <div class="text-md font-semibold flex items-center">{{ names[rate.key] }}</div>
      </div>

      <div class="text-md font-semibold flex items-center absolute left-[50%]">{{ rate.key }}</div>

      <div class="text-md font-semibold flex items-center pe-3">
        {{ (rate.convertedValue * amount).toFixed(2) }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { useDraggable } from "vue-draggable-plus"

const props = defineProps({
  rates: { type: Array, required: true },   // convertedRates
  amount: { type: [Number, String], default: 1 },
  names: { type: Object, required: true },  // currencyCNMap
})
const emit = defineEmits(['sort-end'])

// 拖曳時會就地修改這個陣列（跟原本行為一致）
const sortedKeys = defineModel('sortedKeys', { type: Array, required: true })

const flagImages = import.meta.glob('@/assets/images/flag/*.png', { eager: true, import: 'default' })
const getFlagSrc = (currencyCode) => {
  const key = currencyCode.toLowerCase()
  return flagImages[`/assets/images/flag/ic_flag_${key}.png`] || ''
}

const listRef = ref()
const draggable = ref()
watch(
  listRef,
  async (newVal) => {
    if (newVal) {
      await nextTick()
      draggable.value = useDraggable(listRef, sortedKeys.value, {
        animation: 150,
        handle: '.drag-handle',
        onEnd: () => emit('sort-end'),
      })
    }
  },
  { immediate: true }
)
</script>
