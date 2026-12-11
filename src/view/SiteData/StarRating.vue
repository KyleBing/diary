<template>
    <div
        class="sd-stars"
        role="radiogroup"
        :aria-label="ariaLabel"
        @mouseleave="hover = 0"
    >
        <button
            v-for="n in 5"
            :key="n"
            type="button"
            class="sd-star"
            :class="{ on: n <= display }"
            role="radio"
            :aria-checked="modelValue === n"
            :title="`${n} 星`"
            @mouseenter="hover = n"
            @click="pick(n)"
        >★</button>
        <button
            v-if="clearable && modelValue"
            type="button"
            class="sd-stars-clear"
            title="清除"
            @click="clear"
        >清除</button>
    </div>
</template>

<script lang="ts" setup>
import {computed, ref} from 'vue'

const props = withDefaults(defineProps<{
    modelValue?: number | null
    // 再点当前星级可清空（时间轴可选）
    clearable?: boolean
    ariaLabel?: string
}>(), {
    modelValue: 0,
    clearable: false,
    ariaLabel: '星级',
})

const emit = defineEmits<{
    'update:modelValue': [value: number | undefined]
    change: []
}>()

const hover = ref(0)

const display = computed(() => {
    if (hover.value > 0) return hover.value
    const v = Number(props.modelValue) || 0
    return Math.min(5, Math.max(0, v))
})

function pick(n: number) {
    if (props.clearable && props.modelValue === n) {
        clear()
        return
    }
    emit('update:modelValue', n)
    emit('change')
}

function clear() {
    emit('update:modelValue', undefined)
    emit('change')
}
</script>

<style lang="scss" scoped>
@use "../../scss/plugin" as *;

.sd-stars{
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 28px;
}
.sd-star{
  appearance: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: $radius;
  background: transparent;
  color: $color-border;
  font-size: 22px;
  line-height: 28px;
  cursor: pointer;
  transition: color 0.12s, transform 0.12s;
  &.on{ color: $color-main; }
  &:hover{ transform: scale(1.08); }
}
.sd-stars-clear{
  appearance: none;
  margin-left: 6px;
  height: 22px;
  padding: 0 8px;
  border: 1px solid $color-border;
  border-radius: $radius;
  background: transparent;
  color: $text-subtitle;
  font-size: $fz-small;
  cursor: pointer;
  &:hover{
    color: $text-title;
    background: $bg-light;
  }
}

@media (prefers-color-scheme: dark) {
  .sd-star{
    color: $dark-border-active;
    &.on{ color: $color-main; }
  }
  .sd-stars-clear{
    border-color: $dark-border-active;
    color: $dark-text-subtitle;
    &:hover{
      color: $dark-text-title;
      background: $dark-bg-main;
    }
  }
}
</style>
