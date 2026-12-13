<template>
  <!-- 背景淡入淡出 + 面板從底部滑入 -->
  <div class="fixed inset-0 z-50 flex items-end bg-black/50 transition-opacity duration-300"
    :class="open ? 'opacity-100' : 'opacity-0 pointer-events-none'" @click.self="open = false">
    <div
      class="w-full bg-base-200 p-4 space-y-3 rounded-t-2xl transition-transform duration-300 ease-out border border-gray-700"
      :class="open ? 'translate-y-0' : 'translate-y-full'">
      <div class="text-right text-sm opacity-60 min-h-[1.25rem] break-all">{{ expr || '0' }}</div>
      <div class="text-right text-3xl font-semibold min-h-[2.25rem]">{{ calcResult ?? '' }}</div>

      <div class="grid grid-cols-4 gap-2">
        <button v-for="k in calcKeys" :key="k" @click="pressKey(k)"
          class="btn py-3 text-lg transition-transform duration-100 active:scale-95 bg-[#161A21] border border-gray-700"
          :class="k === '0' ? 'col-span-2' : ''">{{ k }}</button>

        <button @click="applyCalc"
          class="btn w-full py-3 text-md transition-transform duration-100 active:scale-95 bg-[#161A21] border border-gray-700">帶入</button>
      </div>

    </div>
  </div>
</template>

<script setup>
const emit = defineEmits(['apply'])
const open = defineModel('open', { type: Boolean, default: false })

const expr = ref('')
const calcKeys = [
  'AC', '⌫', '÷', '×',
  '7', '8', '9', '-',
  '4', '5', '6', '+',
  '1', '2', '3', '=',
  '0', '.',
]

// 即時算出目前算式的結果（算式不完整時為 null）
const calcResult = computed(() => {
  const s = expr.value.replace(/×/g, '*').replace(/÷/g, '/')
  if (!s || !/^[\d+\-*/.() ]+$/.test(s)) return null // 白名單，只允許數字和運算符號
  try {
    const v = Function(`"use strict";return (${s})`)()
    return Number.isFinite(v) ? Number(v.toFixed(8)) : null
  } catch {
    return null
  }
})

const pressKey = (k) => {
  if (k === 'AC') expr.value = ''
  else if (k === '⌫') expr.value = expr.value.slice(0, -1)
  else if (k === '=') {
    if (calcResult.value !== null) expr.value = String(calcResult.value)
  } else expr.value += k
}

const applyCalc = () => {
  if (calcResult.value !== null) emit('apply', calcResult.value)
  open.value = false
  setTimeout(() => { expr.value = '' }, 300) // 等滑出動畫結束再清空
}
</script>
