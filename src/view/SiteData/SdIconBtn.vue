<template>
    <button
        type="button"
        :class="['sd-item-icon-btn', {'is-danger': danger}]"
        :title="title"
        @click="onClick"
    >
        <img :src="src" :alt="title">
    </button>
</template>

<script lang="ts" setup>
import {computed} from 'vue'
import SVG_ICONS from '@/assets/icons/SVG_ICONS.ts'

const props = withDefaults(defineProps<{
    kind: 'delete' | 'copy' | 'add'
    title?: string
    // 深色底（选中行）用白色图标
    onDark?: boolean
    danger?: boolean
}>(), {
    onDark: false,
    danger: false,
})

const emit = defineEmits<{
    click: [event: MouseEvent]
}>()

const titleMap = {
    delete: '删除',
    copy: '复制',
    add: '添加',
} as const

const title = computed(() => props.title || titleMap[props.kind])

const src = computed(() => {
    const light = SVG_ICONS.tab_icons
    const dark = SVG_ICONS.tab_icons_black
    const pack = props.onDark ? light : dark
    if (props.kind === 'delete') return pack.delete
    if (props.kind === 'copy') return pack.copy
    return pack.add
})

function onClick(event: MouseEvent) {
    // 列表行内操作不冒泡到选中行
    event.stopPropagation()
    emit('click', event)
}
</script>

<style lang="scss" scoped>
@use "sass:color" as color;
@use "../../scss/plugin" as *;

// 统一点击热区与图标视觉尺寸（copy 原图更宽，用 contain 对齐）
.sd-item-icon-btn{
  appearance: none;
  flex-shrink: 0;
  box-sizing: border-box;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: $radius;
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  img{
    width: 18px;
    height: 18px;
    display: block;
    object-fit: contain;
  }
  &:hover{ background: rgba(black, 0.06); }
  &.is-danger:hover{ background: color.adjust($red, $alpha: -0.9); }
}
</style>
