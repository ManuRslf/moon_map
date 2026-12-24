import { ArrowFatDownIcon } from '@phosphor-icons/react/dist/csr/ArrowFatDown';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/csr/ArrowFatRight';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/csr/ArrowFatUp';
import { ArrowUUpLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowUUpLeft';
import { ArrowUpIcon } from '@phosphor-icons/react/dist/csr/ArrowUp';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { CaretUpIcon } from '@phosphor-icons/react/dist/csr/CaretUp';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock';
import { CompassIcon } from '@phosphor-icons/react/dist/csr/Compass';
import { GearSixIcon } from '@phosphor-icons/react/dist/csr/GearSix';
import { GpsFixIcon } from '@phosphor-icons/react/dist/csr/GpsFix';
import { HandGrabbingIcon } from '@phosphor-icons/react/dist/csr/HandGrabbing';
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { MapPinIcon } from '@phosphor-icons/react/dist/csr/MapPin';
import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus';
import { MountainsIcon } from '@phosphor-icons/react/dist/csr/Mountains';
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus';
import { ShareNetworkIcon } from '@phosphor-icons/react/dist/csr/ShareNetwork';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';
import type { IconProps } from '@phosphor-icons/react/dist/lib/types';

/*
 * The app's icons: Phosphor Icons (MIT, phosphoricons.com), one import per icon so only these are
 * bundled. Actions are bold lines, things are solid shapes: both stay crisp at 20 px. (Not
 * duotone: its second tone is a tile behind plus, minus, cross and check.) Always decorative: the
 * control carrying one has the accessible name.
 */
const BASE: IconProps = { size: 20, 'aria-hidden': true, focusable: false };
const ACTION: IconProps = { ...BASE, weight: 'bold' };
const THING: IconProps = { ...BASE, weight: 'fill' };

export const IconSearch = () => <MagnifyingGlassIcon {...ACTION} />;
export const IconClose = () => <XIcon {...ACTION} />;
export const IconPlus = () => <PlusIcon {...ACTION} />;
export const IconMinus = () => <MinusIcon {...ACTION} />;
export const IconLocate = () => <GpsFixIcon {...ACTION} />;
export const IconGrab = () => <HandGrabbingIcon {...ACTION} />;
export const IconCompass = () => <CompassIcon {...ACTION} />;
export const IconPointer = () => <ArrowUpIcon {...ACTION} size={16} />;
export const IconChevronDown = () => <CaretDownIcon {...ACTION} />;
export const IconChevronLeft = () => <CaretLeftIcon {...ACTION} />;
export const IconChevronRight = () => <CaretRightIcon {...ACTION} />;
export const IconApply = () => <CheckIcon {...ACTION} />;
export const IconInfo = () => <InfoIcon {...ACTION} />;
export const IconSettings = () => <GearSixIcon {...ACTION} />;
export const IconUndo = () => <ArrowUUpLeftIcon {...ACTION} size={18} />;
export const IconShare = () => <ShareNetworkIcon {...ACTION} />;

export const IconPlace = () => <MapPinIcon {...THING} />;
export const IconClock = () => <ClockIcon {...THING} />;
export const IconElevation = () => <MountainsIcon {...THING} />;
export const IconUp = () => <ArrowFatUpIcon {...THING} />;
export const IconSide = () => <ArrowFatRightIcon {...THING} />;
export const IconDown = () => <ArrowFatDownIcon {...THING} />;
export const IconNorth = () => <CaretUpIcon {...THING} />;
