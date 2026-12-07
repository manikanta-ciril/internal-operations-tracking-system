export function leadSummary(lead) {
  const financial = lead.financial_details?.[0] || {};
  const requirement = lead.requirements_details?.[0] || {};
  return {
    giver:financial.financial_giver_name || lead.created_by?.name || "Not recorded",
    giverFirm:lead.created_by?.organisation_name || lead.created_by?.organisation?.companyName || lead.giver_organisation?.companyName || "",
    receiver:financial.financial_receiver_name || lead.assigned_user?.name || "Not assigned",
    receiverFirm:lead.organisation?.companyName || "",
    vertical:requirement.vertical_name || requirement.selectRequirement || lead.lead_assigns?.find(item=>item.vertical_name)?.vertical_name || "Vertical not recorded",
    percentage:financial.financial_ciril_share || 7.5,
  };
}
