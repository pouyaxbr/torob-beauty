import type {Venue} from '../sport/catalog.ts';
import type {DemoInventory} from '../sport/demo-inventory.ts';
import {beautyPanelData} from './appointments.ts';
export const salonPath = (venue:Pick<Venue,'siteSlug'|'beauty'>) => (venue.beauty ? '/sites/beauty/' : '/mixin/sites/')+encodeURIComponent(venue.siteSlug || '');
export function salonSiteData(data:DemoInventory):DemoInventory {
  return data.venues.some(v=>v.beauty) ? beautyPanelData(data) : data;
}
