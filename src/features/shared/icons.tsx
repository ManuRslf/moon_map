import { ArrowsInLineHorizontalIcon } from '@phosphor-icons/react/dist/csr/ArrowsInLineHorizontal';
import { ArrowsOutLineHorizontalIcon } from '@phosphor-icons/react/dist/csr/ArrowsOutLineHorizontal';
import { CalendarCheckIcon } from '@phosphor-icons/react/dist/csr/CalendarCheck';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock';
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise';
import { GearSixIcon } from '@phosphor-icons/react/dist/csr/GearSix';
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { MapPinIcon } from '@phosphor-icons/react/dist/csr/MapPin';
import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus';
import { MountainsIcon } from '@phosphor-icons/react/dist/csr/Mountains';
import { NavigationArrowIcon } from '@phosphor-icons/react/dist/csr/NavigationArrow';
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/csr/PencilSimple';
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus';
import { SidebarSimpleIcon } from '@phosphor-icons/react/dist/csr/SidebarSimple';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';
import type { IconProps } from '@phosphor-icons/react/dist/lib/types';

/*
 * The app's icons: Phosphor Icons (MIT, phosphoricons.com), duotone, one import per icon so only
 * these are bundled. Always decorative: the control carrying one has the accessible name.
 */
const PROPS: IconProps = { size: 20, weight: 'duotone', 'aria-hidden': true, focusable: false };

export const IconPanelOpen = () => <SidebarSimpleIcon {...PROPS} />;
export const IconPanelClose = () => <SidebarSimpleIcon {...PROPS} />;
export const IconSearch = () => <MagnifyingGlassIcon {...PROPS} />;
export const IconClock = () => <ClockIcon {...PROPS} />;
export const IconNow = () => <ClockCounterClockwiseIcon {...PROPS} />;
export const IconClose = () => <XIcon {...PROPS} />;
export const IconPlus = () => <PlusIcon {...PROPS} />;
export const IconMinus = () => <MinusIcon {...PROPS} />;
export const IconLocate = () => <NavigationArrowIcon {...PROPS} />;
export const IconChevronDown = () => <CaretDownIcon {...PROPS} />;
export const IconChevronLeft = () => <CaretLeftIcon {...PROPS} />;
export const IconChevronRight = () => <CaretRightIcon {...PROPS} />;
export const IconExpand = () => <ArrowsOutLineHorizontalIcon {...PROPS} />;
export const IconCollapse = () => <ArrowsInLineHorizontalIcon {...PROPS} />;
export const IconSettings = () => <GearSixIcon {...PROPS} />;
export const IconEdit = () => <PencilSimpleIcon {...PROPS} />;
export const IconApply = () => <CheckIcon {...PROPS} />;
export const IconElevation = () => <MountainsIcon {...PROPS} />;
export const IconInfo = () => <InfoIcon {...PROPS} />;
export const IconTry = () => <CalendarCheckIcon {...PROPS} />;
export const IconPlace = () => <MapPinIcon {...PROPS} />;
