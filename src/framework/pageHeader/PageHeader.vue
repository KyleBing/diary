<template>
    <div class="page-header">
        <div class="page-back-btn" @click="router.back()">
            <TabIcon icon="关闭"/>
        </div>
        <div class="page-title">{{ title }}</div>
        <slot name="after-title"/>
        <div class="page-subtitle" v-if="subtitle">{{ subtitle }}</div>
        <slot/>
    </div>
</template>

<script lang="ts" setup>
import TabIcon from "@/components/TabIcon.vue";
import {useRouter} from "vue-router";
const router = useRouter()

withDefaults(defineProps<{
    title: string,
    subtitle?: string
}>(), {
    title: "标题"
})
</script>

<style lang="scss" scoped>
@use "page-header" as *;
</style>


