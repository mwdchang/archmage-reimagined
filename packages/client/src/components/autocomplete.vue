<template>
  <div class="relative w-[200px]">
    <input 
      type="text" 
      v-model="searchStr" 
      @input="filterOptions" 
      @focus="showDropdown = true"
      @blur="hideDropdown"
      @keydown.down.prevent="highlightNext"
      @keydown.up.prevent="highlightPrev"
      @keydown.enter.prevent="selectHighlighted"
      placeholder="search..."
    />

    <div
      v-if="showDropdown && filteredOptions.length"
      ref="dropdownRef"
      class="absolute top-full left-0 min-w-full border border-[#ccc] rounded-lg bg-[#333] max-h-[150px] overflow-y-auto z-10"
      :class="{ 'right-0': !isTabular }"
    >
      <ul
        class="list-none m-0 p-0"
        :class="isTabular ? 'table w-full' : 'block'"
      >
        <li
          v-for="(option, index) in filteredOptions"
          :key="option.id"
          :ref="(el) => { optionRefs[index] = el as HTMLLIElement | null }"
          class="cursor-pointer"
          :class="[
            isTabular ? 'table-row' : 'p-2',
            { 'bg-[#007bff] text-white': index === highlightedIndex }
          ]"
          @mousedown.prevent="selectOption(option)"
        >
          <template v-if="Array.isArray(option.label)">
            <span
              v-for="(col, colIndex) in option.label"
              :key="colIndex"
              class="table-cell p-2 whitespace-nowrap"
            >
              {{ col }}
            </span>
          </template>
          <template v-else-if="isTabular">
            <span class="table-cell p-2 whitespace-nowrap">
              {{ option.label }}
            </span>
          </template>
          <template v-else>
            {{ option.label }}
          </template>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { AutocompleteCandidate } from 'shared/src/common';
import { computed, nextTick, ref } from 'vue'


const emit = defineEmits<{
  (e: 'selected-value', value: AutocompleteCandidate): void;
}>()


interface Props {
  optionsFn: (d: string) => Promise<AutocompleteCandidate[]>;
}
const props = defineProps<Props>();


const searchStr = ref('')
const showDropdown = ref(false)
const filteredOptions = ref<AutocompleteCandidate[]>([])
const highlightedIndex = ref(-1)
const dropdownRef = ref<HTMLDivElement | null>(null)
const optionRefs = ref<(HTMLLIElement | null)[]>([])
const isTabular = computed(() => filteredOptions.value.some(option => Array.isArray(option.label)))

const filterOptions = async () => {
  // filteredOptions.value = options.filter(option => 
  //   option.toLowerCase().includes(searchStr.value.toLowerCase())
  // )
  // highlightedIndex.value = -1 // reset highlight on new input

  optionRefs.value = [];
  filteredOptions.value = await props.optionsFn(searchStr.value.toLocaleLowerCase());
  showDropdown.value = true;
  highlightedIndex.value = -1 // reset highlight on new input
}

const selectOption = (option: AutocompleteCandidate) => {
  searchStr.value = Array.isArray(option.label) ? option.label.join(' ') : option.label;
  showDropdown.value = false;
  emit('selected-value', option);
}

const hideDropdown = () => {
  setTimeout(() => showDropdown.value = false, 100)
}

// keyboard navigation
const scrollHighlightedIntoView = async () => {
  await nextTick();
  const container = dropdownRef.value;
  const el = optionRefs.value[highlightedIndex.value];
  if (!container || !el) return;

  const containerRect = container.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();

  if (elRect.top < containerRect.top) {
    container.scrollTop -= containerRect.top - elRect.top;
  } else if (elRect.bottom > containerRect.bottom) {
    container.scrollTop += elRect.bottom - containerRect.bottom;
  }
}

const highlightNext = () => {
  if (filteredOptions.value.length === 0) return
  highlightedIndex.value = (highlightedIndex.value + 1) % filteredOptions.value.length
  scrollHighlightedIntoView()
}

const highlightPrev = () => {
  if (filteredOptions.value.length === 0) return
  highlightedIndex.value = (highlightedIndex.value - 1 + filteredOptions.value.length) % filteredOptions.value.length
  scrollHighlightedIntoView()
}

const selectHighlighted = () => {
  if (filteredOptions.value.length === 1) {
    selectOption(filteredOptions.value[0]);
    emit('selected-value', filteredOptions.value[0]);
  } else if (highlightedIndex.value >= 0) {
    selectOption(filteredOptions.value[highlightedIndex.value]);
    emit('selected-value', filteredOptions.value[highlightedIndex.value]);
  }
}
</script>


