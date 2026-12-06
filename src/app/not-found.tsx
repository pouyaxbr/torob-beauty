import ErrorScreen from '../components/shared/error-screen';
export default function NotFound(){return <ErrorScreen status={404} mixin={process.env.SITE_MODE==='mixin'}/>;}
