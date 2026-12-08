<template>
    <div
        :class="['menu-panel-container', {flush: noPadding}]"
        :style="`height:  ${projectStore.insets.heightPanel}px`"
    >
        <slot/>
    </div>
</template>

<script lang="ts" setup>
import {useProjectStore} from "@/pinia/useProjectStore.ts";
const projectStore = useProjectStore()

withDefaults(defineProps<{
    // 贴边布局，去掉外层 padding
    noPadding?: boolean
}>(), {
    noPadding: false,
})

</script>

<style lang="scss" scoped>
@use "../scss/plugin" as *;
.menu-panel-container{
    padding: 30px;
    overflow-y: auto;
    background-color: $bg-menu;
    border-radius: $radius-whole-ui;
    &.flush{
        padding: 0;
        overflow: hidden;
        display: flex;
        flex-flow: column nowrap;
        > *{
            flex: 1 1 auto;
            min-height: 0;
        }
    }
}

// MacbookPro
@media (min-width: $grid-separate-width-sm ) and (max-width: $grid-separate-width-big) {
    .menu-panel-container {
        padding: 20px 15px;
    }
}

// MOBILE
@media (max-width: $grid-separate-width-sm) {
    .menu-panel-container {
        padding: 20px 15px;
    }
}

// DARK
@media (prefers-color-scheme: dark) {
    .menu-panel-container{
        background-color: $dark-bg-menu;
    }

}
</style>
