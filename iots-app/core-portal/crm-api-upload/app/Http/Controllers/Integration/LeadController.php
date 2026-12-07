<?php

namespace App\Http\Controllers\Integration;

use App\Http\Controllers\Controller;
use App\Models\Lead;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LeadController extends Controller
{
    private const FIELDS = [
        'id', 'lead_status', 'leadStatus', 'negotiation_status_id',
        'assigned_to', 'assigned_orgid', 'assigned_user_id', 'user_id',
        'assigned_date', 'created_at', 'updated_at',
    ];

    public function index(Request $request)
    {
        $filters = $request->validate([
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
            'completeness' => 'sometimes|in:ready,incomplete',
            'include' => 'sometimes|in:details',
            'status' => 'sometimes|integer|min:0',
            'from' => 'sometimes|date_format:Y-m-d',
            'to' => 'sometimes|date_format:Y-m-d' . ($request->filled('from') ? '|after_or_equal:from' : ''),
        ]);
        $query = Lead::query()->select(self::FIELDS);
        if (isset($filters['status'])) $query->where('lead_status', $filters['status']);
        if (isset($filters['from'])) $query->where('created_at', '>=', $filters['from'] . ' 00:00:00');
        if (isset($filters['to'])) $query->where('created_at', '<', date('Y-m-d', strtotime($filters['to'] . ' +1 day')) . ' 00:00:00');
        // Presence checks run before pagination so totals reflect each workflow section.
        $hasClient = "EXISTS (SELECT 1 FROM client_details c WHERE c.lead_id=leads.id AND (NULLIF(TRIM(c.companyname),'') IS NOT NULL OR NULLIF(TRIM(c.firstname),'') IS NOT NULL OR NULLIF(TRIM(c.lastname),'') IS NOT NULL))";
        $hasRequirement = "EXISTS (SELECT 1 FROM requirements_details r WHERE r.lead_id=leads.id AND (NULLIF(TRIM(r.selectRequirement),'') IS NOT NULL OR NULLIF(TRIM(r.transaction_type),'') IS NOT NULL OR NULLIF(TRIM(r.otherdetails),'') IS NOT NULL))";
        if (isset($filters['completeness'])) {
            $query->whereRaw(($filters['completeness'] === 'incomplete' ? 'NOT ' : '') . '(' . $hasClient . ' AND ' . $hasRequirement . ')');
        }
        $page = $query->orderByDesc('id')->paginate($filters['per_page'] ?? 25);
        return response()->json([
            'data' => $this->enrich($page->items(), ($filters['include'] ?? '') === 'details'),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total()],
            'source' => 'CIRIL CRM', 'fetched_at' => now()->toIso8601String(),
        ]);
    }

    public function show($id)
    {
        $lead = Lead::query()->select(self::FIELDS)->findOrFail($id);
        return response()->json(['data' => $this->enrich([$lead], true)[0], 'source' => 'CIRIL CRM', 'fetched_at' => now()->toIso8601String()]);
    }

    private function enrich(array $leads, bool $detail): array
    {
        $ids = array_map(function ($lead) { return $lead->id; }, $leads);
        if (!$ids) return [];
        $users = DB::table('users')->select('id','name','orgId','email','phoneNumber','designation')->get()->keyBy('id');
        $companies = DB::table('company')->select('id','companyName','name')->get()->keyBy('id');
        $statuses = DB::table('lead_status_types')->pluck('statu_type','id');
        $workflowStatuses = DB::table('status_types')->pluck('status','id');
        $negotiations = DB::table('negotiation_statuses')->pluck('negotiation_status','id');
        $verticals = DB::table('verticals')->pluck('verName','verId');
        $children = [];
        $tables = $detail
            ? ['client_details','requirements_details','financial_details','brokerage','payments','lead_assigns','lead_remarks_histrory','proposels','lead_statuses']
            : ['client_details','requirements_details'];
        foreach ($tables as $table) {
            $children[$table] = DB::table($table)->whereIn('lead_id', $ids)->get()->groupBy('lead_id');
        }
        return array_map(function ($lead) use ($users,$companies,$statuses,$negotiations,$children,$detail,$verticals,$workflowStatuses) {
            $record = $lead->toArray();
            $record['status'] = $workflowStatuses[$lead->lead_status] ?? 'Status not mapped';
            $record['lifecycle_status'] = $statuses[$lead->leadStatus] ?? null;
            $record['negotiation'] = $negotiations[$lead->negotiation_status_id] ?? null;
            $record['assigned_user'] = $users[$lead->assigned_user_id] ?? null;
            $record['created_by'] = $users[$lead->user_id] ?? null;
            $record['giver_organisation'] = $companies[$record['created_by']->orgId ?? null] ?? null;
            $record['organisation'] = $companies[$lead->assigned_orgid] ?? null;
            foreach ($children as $table => $rows) {
                $record[$table] = ($rows[$lead->id] ?? collect())->values()->map(function ($row) use ($users,$companies,$statuses,$verticals,$table) {
                    if (isset($row->user_id)) $row->author_name = $users[$row->user_id]->name ?? 'User not mapped';
                    if (isset($row->orgId)) $row->organisation_name = $companies[$row->orgId]->companyName ?? 'Organisation not mapped';
                    $vertical = $row->vertical_id ?? $row->verId ?? $row->selected_requirement_id ?? null;
                    if ($vertical !== null) $row->vertical_name = $verticals[$vertical] ?? 'Vertical not mapped';
                    if (isset($row->status_id)) $row->status_label = $statuses[$row->status_id] ?? 'Status not mapped';
                    if ($table === 'payments') $row->payment_status_label = (string)$row->payment_status === '1' ? 'Payment Done' : ((string)$row->payment_status === '0' ? 'Payment Pending' : 'Status not mapped');
                    return $row;
                })->all();
            }
            return $record;
        }, $leads);
    }

    public function resources(Request $request, $resource = null)
    {
        $catalog = config('integration_resources');
        if ($resource === null) return response()->json(['data'=>array_keys($catalog),'source'=>'CIRIL CRM']);
        abort_unless(isset($catalog[$resource]),404);
        $filters=$request->validate(['page'=>'sometimes|integer|min:1','per_page'=>'sometimes|integer|min:1|max:100']);
        $columns=$catalog[$resource];
        $page=DB::table($resource)->select($columns)->orderBy($columns[0])->paginate($filters['per_page'] ?? 25);
        return response()->json(['data'=>$page->items(),'meta'=>['current_page'=>$page->currentPage(),'last_page'=>$page->lastPage(),'per_page'=>$page->perPage(),'total'=>$page->total()],'source'=>'CIRIL CRM','fetched_at'=>now()->toIso8601String()]);
    }
}
