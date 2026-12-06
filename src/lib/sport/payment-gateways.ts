import type {Venue} from './catalog.ts';
export type GatewayType = 'cash' | 'installment';
export const gatewayLabels:Record<GatewayType,string> = {cash:'نقدی آزمایشی',installment:'قسطی آزمایشی'};
export function connectedGateways(venue:Pick<Venue,'commerceReadiness'>):GatewayType[]{
 const readiness=venue.commerceReadiness;
 if(!readiness?.demo || !readiness.enamadVerified || !readiness.gatewayVerified)return [];
 // Existing demo connections are cash gateways until the owner connects installments.
 return readiness.gatewayTypes ? readiness.gatewayTypes.filter((g,i,a)=>['cash','installment'].includes(g)&&a.indexOf(g)===i) : ['cash'];
}
