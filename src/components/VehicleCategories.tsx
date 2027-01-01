import {
  ArrowRight,
  Bike,
  Bus,
  Car,
  CarFront,
  Package,
  Truck,
} from 'lucide-react';
import { VEHICLE_CATEGORIES } from '../data/demoGarages';
import type { VehicleCategoryId } from '../types/garage';

interface VehicleCategoriesProps {
  activeCategory: VehicleCategoryId;
  onSelectCategory: (category: Exclude<VehicleCategoryId, 'all'>) => void;
}

const CATEGORY_ICONS = {
  'two-wheeler': Bike,
  car: Car,
  suv: CarFront,
  truck: Truck,
  bus: Bus,
  commercial: Package,
};

export function VehicleCategories({
  activeCategory,
  onSelectCategory,
}: VehicleCategoriesProps) {
  return (
    <section
      id="vehicle-categories"
      className="bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[#0F6E50]">
              Coverage across every road segment
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
              Vehicle Categories
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-600 sm:text-right">
            Select any category to search registered workshops and Google Maps results nearby.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {VEHICLE_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.id];
            const isSelected = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className={`group flex flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-150 ${
                  isSelected
                    ? 'border-[#168B66] bg-[#F0FAF6]'
                    : 'border-slate-200 bg-white hover:border-[#102A43]/30 hover:bg-[#F8FAFC]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                        isSelected
                          ? 'bg-[#168B66] text-white'
                          : 'bg-[#F2F6FA] text-[#102A43] group-hover:bg-[#102A43] group-hover:text-white'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <ArrowRight
                      className={`h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${
                        isSelected ? 'text-[#0F6E50]' : 'text-slate-400 group-hover:text-[#102A43]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <h3 className="mt-5 font-display text-xl font-semibold text-[#102A43]">
                    {category.label}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#0F6E50]">
                    {category.examples}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {category.description}
                  </p>
                </div>

                <span className="mt-5 text-sm font-semibold text-[#102A43]">
                  Search nearby garages
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
