import {hasTorobOffer} from "./discounts.ts";
import type {Venue} from './catalog.ts';
import {connectedGateways} from './payment-gateways.ts';
export function installmentAvailable(venue:Pick<Venue,'connection'|'installments'|'commerceReadiness'>){
 return venue.connection==='mixin' ? connectedGateways(venue).includes('installment') : venue.installments===true;
}
export function matchesBookingBenefits(venue:Venue,discounted:boolean,installments:boolean){return (!discounted || hasTorobOffer(venue)) && (!installments || installmentAvailable(venue));}
export function bookingPresentation(appearance:{mode:'light'|'dark';color:string}|undefined,source:string|null,mode:string|null){return {mode:source==='torob' && (mode==='dark'||mode==='light')?mode:appearance?.mode || 'light',color:source==='torob'?'red':appearance?.color || 'red'} as const;}
