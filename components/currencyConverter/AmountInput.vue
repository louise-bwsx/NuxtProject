<template>
  <div class="flex items-center space-x-2">
    <el-select v-model="selectedCurrency" size="large" class="shrink-0" style="width: 160px">
      <el-option v-for="item in options" :key="item.code" :label="item.name" :value="item.name" />
    </el-select>

    <el-input class="flex-1 min-w-0" type="number" v-model="amount" placeholder="請輸入金額" clearable size="large" />

    <button @click="emit('open-calc')" class="btn px-4 shrink-0 whitespace-nowrap">計算</button>
  </div>
</template>

<script setup>
defineProps({
  options: { type: Array, required: true }, // currencyOptions: [{ code, name }]
})
const emit = defineEmits(['open-calc'])

const selectedCurrency = defineModel('selectedCurrency')
const amount = defineModel('amount')
</script>
