const patterns={
 'Office: first Friday':[5,1],
 'Hotels: first Saturday':[6,1],
 'Retail: second Saturday':[6,2],
 'Logistic And Warehouse: third Saturday':[6,3],
 'Land and Logistic And Warehouse: fourth Saturday':[6,4]
};
function matches(date,rule){
 const pair=patterns[rule];if(!pair)return rule==='Custom date';
 const when=new Date(date+'T12:00:00Z');return when.getUTCDay()===pair[0]&&Math.floor((when.getUTCDate()-1)/7)+1===pair[1];
}
module.exports={patterns,matches};
