<template>
    <!-- 与导航栏日记删除同款 toast，定位在点击附近 -->
    <div v-show="modelValue" class="sd-confirm-toast fadeIn animated-fast">
        <div
            class="toast"
            :style="`left: ${pos.left}px; top: ${pos.top}px; margin: 0;`"
        >
            <div class="toast-header">{{ title }}</div>
            <div class="toast-body"></div>
            <div class="toast-footer">
                <div class="btn-cancel" @click="onCancel">取消</div>
                <div class="btn-confirm" @click="onConfirm">确定</div>
            </div>
        </div>
        <div class="mask" @click="onCancel"></div>
    </div>
</template>

<script lang="ts" setup>
import {reactive, watch} from 'vue'

const props = withDefaults(defineProps<{
    modelValue: boolean
    title?: string
    x?: number
    y?: number
}>(), {
    title: '确认删除',
    x: 0,
    y: 0,
})

const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    confirm: []
    cancel: []
}>()

const pos = reactive({left: 0, top: 0})

watch(
    () => [props.modelValue, props.x, props.y] as const,
    ([show, x, y]) => {
        if (!show) return
        // 贴在点击下方，避免跑出视口
        const toastW = 240
        const toastH = 120
        pos.left = Math.min(Math.max(12, x - 100), window.innerWidth - toastW - 12)
        pos.top = Math.min(Math.max(12, y + 12), window.innerHeight - toastH - 12)
    },
    {immediate: true},
)

function onCancel() {
    emit('update:modelValue', false)
    emit('cancel')
}

function onConfirm() {
    emit('update:modelValue', false)
    emit('confirm')
}
</script>

<style lang="scss" scoped>
.sd-confirm-toast{
  z-index: 1200;
  position: fixed;
  inset: 0;
  .mask{
    position: absolute;
    inset: 0;
  }
}
</style>
