<template>
    <div class="edit-category-selector">
        <div
            class="category-wrapper"
            @click="chooseCategory(category.name_en)"
            v-for="category in categoryList"
            :key="category.name_en">
            <div
                class="category"
                :style="itemStyle(categorySelected === category.name_en, category)"
            >{{ category.name }}
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import {computed, ref, watch} from "vue";
import {CategoryEntity} from "@/entity/Category.ts";
import {useStatisticStore} from "@/pinia/useStatisticStore.ts";

const props = withDefaults(defineProps<{
    category: string
}>(), {
    category: 'life'
})

const emit = defineEmits(['change'])

const categorySelected = ref(props.category)

// 显示未隐藏的类别；当前日记所属类别即使被隐藏也保留，避免编辑旧日记时看不到其类别
const categoryList = computed(() => {
    const statisticStore = useStatisticStore()
    return statisticStore.categoryAll.filter(item =>
        item.name_en === categorySelected.value || statisticStore.categoryVisible.includes(item)
    )
})

watch(() => props.category, () => {
    categorySelected.value = props.category
})
watch(categorySelected, newValue => {
    emit('change', newValue)
})

function itemStyle(active: boolean, category: CategoryEntity) {
    if (active) {
        return `color: white; background-color: ${category.color}`
    } else {
        return `color: ${category.color}`
    }
}
function chooseCategory(categoryName: string) {
    categorySelected.value = categoryName
}
</script>

<style lang="scss" scoped>
@use "editor-category-selector" as *;
</style>
