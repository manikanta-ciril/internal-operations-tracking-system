import RoyaltyCoordination from './RoyaltyCoordination';
export default function Collections(props){return <RoyaltyCoordination key={`${props.dbms?'dbms':props.membership?'membership':'royalty'}:${props.leadId}`} {...props}/>;}
