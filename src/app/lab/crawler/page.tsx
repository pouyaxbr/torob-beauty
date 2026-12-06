import {notFound} from 'next/navigation';
import CrawlerLab from './viewer';
export default function Page(){if(process.env.NODE_ENV!=='development')notFound();return <CrawlerLab/>;}
