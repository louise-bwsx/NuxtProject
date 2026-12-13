<template>
  <div class="flex flex-col mx-auto w-full h-full space-y-4 p-6 overflow-hidden aaa">
    <div class="text-lg font-semibold flex items-center">上次更新時間 {{ formattedLastRefreshTime }}</div>

    <button @click="resetSort" class="btn px-4 py-2">清除存檔排序</button>

    <div ref="currencyListRef" class="flex-1 overflow-auto">
      <div v-for="rate in convertedRates" :key="rate.key" class="flex w-full justify-between items-center border-b py-3 relative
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
          <div class="text-lg font-semibold flex items-center">{{ currencyCNMap[rate.key] }}</div>
        </div>

        <div class="text-lg font-semibold flex items-center absolute left-[50%]">{{ rate.key }}</div>

        <div class="text-lg font-semibold flex items-center pe-3">
          {{ (rate.convertedValue * amount).toFixed(2) }}
        </div>
      </div>
    </div>

    <div class="flex space-x-2">
      <el-select v-model="selectedCurrency" size="large" style="width: 110px">
        <el-option v-for="item in currencyOptions" :key="item.code" :label="item.name" :value="item.name" />
      </el-select>

      <el-input class="flex-1" type="number" v-model="amount" placeholder="請輸入金額" clearable size="large" />

      <button @click="showCalc = true" class="btn px-4 shrink-0 whitespace-nowrap">計算</button>
    </div>

    <!-- 榜樣目前最好的背景淡入淡出選單 -->
    <!-- 計算機面板：背景淡入淡出 + 面板從底部滑入 -->
    <div class="fixed inset-0 z-50 flex items-end bg-black/50 transition-opacity duration-300"
      :class="showCalc ? 'opacity-100' : 'opacity-0 pointer-events-none'" @click.self="showCalc = false">
      <div class="w-full bg-base-200 p-4 space-y-3 rounded-t-2xl transition-transform duration-300 ease-out"
        :class="showCalc ? 'translate-y-0' : 'translate-y-full'">
        <div class="text-right text-sm opacity-60 min-h-[1.25rem] break-all">{{ expr || '0' }}</div>
        <div class="text-right text-3xl font-semibold min-h-[2.25rem]">{{ calcResult ?? '' }}</div>

        <div class="grid grid-cols-4 gap-2">
          <button v-for="k in calcKeys" :key="k" @click="pressKey(k)"
            class="btn py-3 text-lg transition-transform duration-100 active:scale-95"
            :class="k === '0' ? 'col-span-2' : ''">{{ k }}</button>
        </div>

        <button @click="applyCalc"
          class="btn w-full py-3 text-lg transition-transform duration-100 active:scale-95">帶入金額</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useDraggable } from "vue-draggable-plus";

usePageSeo({
  title: '貨幣計算機',
  description: '貨幣計算機',
  url: 'https://www.louise.tw/currencyConverter'
})

const dateTimeStore = useDateTimeStore()

const amount = ref(1)
const selectedCurrency = ref("台幣")
const rates = ref([])

const flagImages = import.meta.glob('@/assets/images/flag/*.png', { eager: true, import: 'default' })
const commonCurrencies = [
  'TWD',
  'USD',
  'JPY',
  'HKD',
  'AUD',
  'NZD',
  'PHP',
  'EUR',
  'KRW',
  'CNY',
  'GBP',
  'CAD',
  'CHF',
  'ZAR',
  'SEK',
  'SGD',
  'THB',
  'IDR',
  'VND',
  'MYR',
]
const currencyCNMap = {
  TWD: '台幣', USD: '美金', HKD: '港幣', AUD: '澳幣', GBP: '英鎊', CAD: '加拿大幣', SGD: '新加坡幣', CHF: '瑞士法郎', JPY: '日圓', ZAR: '南非幣', SEK: '瑞典幣', NZD: '紐元', THB: '泰幣', PHP: '菲國比索', IDR: '印尼幣', EUR: '歐元', KRW: '韓元', VND: '越南盾', MYR: '馬來幣', CNY: '人民幣',
}
const lastRefreshTime = ref("")
const formattedLastRefreshTime = ref("")
const sortedKeys = ref([...commonCurrencies]) // 初始順序與 commonCurrencies 一樣

// 拖曳相關
const currencyListRef = ref();
const draggable = ref();
watch(
  currencyListRef,
  async (newVal) => {
    if (newVal) {
      await nextTick()
      draggable.value = useDraggable(currencyListRef, sortedKeys.value, {
        animation: 150,
        handle: '.drag-handle',
        onEnd: () => {
          localStorage.setItem('sortedKeys', JSON.stringify(sortedKeys.value))
        }
      })
    }
  },
  { immediate: true }
)

watch(
  selectedCurrency,
  () => {
    localStorage.setItem("selectedCurrency", selectedCurrency.value)
  }
)

const selectedCurrencyCode = computed(() => {
  return Object.keys(currencyCNMap).find(key => currencyCNMap[key] === selectedCurrency.value) || 'USD'
})

const sortedRates = computed(() => {
  return sortedKeys.value
    .map(key => rates.value.find(rate => rate.key === key))
    .filter(Boolean) // 避免 null
})

const convertedRates = computed(() => {
  const selectedKey = selectedCurrencyCode.value
  const selectedRate = Number(rates.value.find(r => r.key === selectedKey)?.value || 1)

  return sortedRates.value.map(rate => ({
    ...rate,
    convertedValue: (Number(rate.value) / selectedRate).toFixed(2),
  }))
})

const refreshCurrency = async () => {
  const resp = await $fetch(`https://api.coinbase.com/v2/exchange-rates`)

  const allRates = resp.data.rates

  // 按照 commonCurrencies 的順序來組出 rates
  rates.value = commonCurrencies
    .filter(key => key in allRates)
    .map(key => ({ key, value: allRates[key] }))

  saveRefreshTime()
  localStorage.setItem("rates", JSON.stringify(rates.value))
}

const saveRefreshTime = () => {
  const now = dateTimeStore.now()
  // 20251013 取消now.toLocaleString now.toISOString 因為now的回傳值更改了
  lastRefreshTime.value = now
  // 20261213 畫面上的時間也要即時更新
  formattedLastRefreshTime.value = now
  localStorage.setItem("formattedLastRefreshTime", now)
  localStorage.setItem("lastRefreshTime", now)
}

const resetSort = () => {
  sortedKeys.value.splice(0, sortedKeys.value.length, ...commonCurrencies)
  localStorage.removeItem('sortedKeys')
}

const getFlagSrc = (currencyCode) => {
  const key = currencyCode.toLowerCase()
  return flagImages[`/assets/images/flag/ic_flag_${key}.png`] || ''
}

// 20261213 順序跟列表（sortedKeys）保持一致
const currencyOptions = computed(() => {
  return sortedKeys.value
    .filter(code => code in currencyCNMap)
    .map(code => ({ code, name: currencyCNMap[code] }))
})

const showCalc = ref(false)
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
  if (calcResult.value !== null) amount.value = calcResult.value
  showCalc.value = false
  setTimeout(() => { expr.value = '' }, 300) // 等滑出動畫結束再清空
}

onMounted(async () => {
  const storedCurrency = localStorage.getItem('selectedCurrency')
  if (storedCurrency == null || storedCurrency == "null") {
    selectedCurrency.value = "台幣"
  } else {
    selectedCurrency.value = storedCurrency
  }

  const storedKeys = localStorage.getItem('sortedKeys')
  if (storedKeys) {
    sortedKeys.value = JSON.parse(storedKeys)
  }

  // 先顯示快取，讓畫面不會空白（抓取失敗時也能保底）
  const cachedRates = localStorage.getItem("rates")
  if (cachedRates) {
    rates.value = JSON.parse(cachedRates)
    formattedLastRefreshTime.value = localStorage.getItem("formattedLastRefreshTime") || ""
  }

  // 每次進入頁面都即時更新匯率與更新時間
  try {
    await refreshCurrency()
  } catch (e) {
    console.error('匯率更新失敗，使用快取資料', e)
  }
})
</script>

<!-- 20260417 .el-select__popper 是掛在 body 底下的 所以不能用 scoped 加上scoped反而會失效 -->
<style>
/* 下拉選單本體 */
.el-select__popper.el-popper {
  background-color: #1f2937 !important;
  border-color: #4b5563 !important;
}

/* option字體顏色 */
.el-select__popper .el-select-dropdown__item {
  color: #f9fafb !important;
}

/* 下拉箭頭 */
.el-select__popper .el-popper__arrow::before {
  background-color: #1f2937 !important;
  border-color: #4b5563 !important;
}

/* 下拉選單 */
.el-select__wrapper {
  background-color: #1d232b !important;
}

/* label的字體顏色 */
.el-select__placeholder {
  color: #f9fafb !important;
}

/* 選擇後的option */
.el-select-dropdown__item.is-hovering {
  background-color: #9093996a;
}
</style>
