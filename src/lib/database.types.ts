// Typed Postgres schema for the Supabase client.
//
// This is hand-maintained for the tables the app touches. It mirrors
// database/complete-schema.sql. Once the Supabase project is linked you can
// regenerate the full file with:
//   supabase gen types typescript --linked > src/lib/database.types.ts
//
// Money columns are NUMERIC in Postgres and arrive as `number` over the wire,
// but all money *math* must go through $lib/money — never raw arithmetic.

export type QueryStatus = 'New Query' | 'Working' | 'Quoted' | 'Booking' | 'Cancelled';

// Payment + check-in status, only meaningful once a Booking-stage query is
// marked complete. Driven by recorded payments vs the package total and the
// trip's final date (see $features/bookings/lifecycle). While a booking is still
// being built, booking_status is NULL.
//   Payment Done - Check-in Left — paid in full, trip ahead
//   Payment Pending - Check-in Left — balance > 0, trip ahead
//   Payment Pending - Travel Done   — trip over but still owed
//   Completed                    — paid in full AND trip's final date passed
export type BookingStatus =
	| 'Payment Done - Check-in Left'
	| 'Payment Pending - Check-in Left'
	| 'Payment Pending - Travel Done'
	| 'Completed';

export type Currency = 'PKR' | 'SAR' | 'USD' | 'AED' | 'EUR' | 'GBP';

export type UserRole = 'admin' | 'manager' | 'agent' | 'finance' | 'viewer';

export type PackageType = 'Umrah' | 'Umrah Plus' | 'Hajj' | 'Tour' | 'Leisure';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type HajjCurrency = 'USD' | 'SAR';
export type HajjRoomType = 'Sharing' | 'Quad' | 'Triple' | 'Double';
export type HajjOptionCode = 'A' | 'B';
export type HajjProposalStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'archived';

/** A frozen Hajj family quote (see hajj/snapshot.ts). */
export interface HajjProposalSnapshot {
	roe: number;
	usd_rate: number | null;
	travellers: HajjSnapshotTraveller[];
}

export interface HajjSnapshotTraveller {
	/** Position-independent id used inside the snapshot (mehram links point at it). */
	ref: string;
	passenger_id: string;
	is_lead: boolean;
	package_id: string;
	option_code: HajjOptionCode;
	room_type: HajjRoomType;
	sell_price: number;
	ticket_airline: string | null;
	ticket_cost_pkr: number;
	ticket_sell_pkr: number;
	notes: string | null;
	sort_order: number;
	marital_status: string | null;
	blood_group: BloodGroup | null;
	fiqah: string | null;
	performed_hajj_5y: boolean | null;
	hajj_e_badal: boolean | null;
	group_worker: boolean | null;
	is_diabetic: boolean | null;
	is_smoker: boolean | null;
	profession: string | null;
	mehram_ref: string | null;
	mehram_relation: string | null;
	kin_name: string | null;
	kin_phone: string | null;
	kin_cnic: string | null;
	kin_relation: string | null;
	addons: { addon_id: string; qty: number; cost_override: number | null; sell_price: number }[];
	/** Other services entered by hand (absent in snapshots saved before they existed). */
	extras?: { label: string; currency: HajjCurrency | 'PKR'; cost: number; sell_price: number }[];
}
export type HajjSeries =
	| 'platinum_makkah_medinah'
	| 'platinum_aziziya_makkah_medinah'
	| 'platinum_aziziya_medinah';
export type HajjDayKind = 'stay' | 'mina' | 'arafat' | 'departure';
export type HajjAddonKind =
	| 'per_person'
	| 'per_person_by_room'
	| 'per_night_by_room'
	| 'pooled_vehicle';

/** quotations.pp_split — the by-type (adult / child / infant) per-person prices. */
export interface QuotePpSplit {
	/** Shared costs ('hotels' | 'transfers' | 'other') children / infants pay a share of. */
	child_shares: string[];
	infant_shares: string[];
	adult: number | null;
	child: number | null;
	infant: number | null;
}

/** app_lists.kind — the small pick-lists staff manage in Settings. */
export type AppListKind = 'visa_type' | 'air_route';

/** transport_routes.category — how routes are grouped in the picker and rate grid. */
export type TransportRouteCategory =
	| 'Airport'
	| 'City to city'
	| 'Complete trip'
	| 'Multi-stop'
	| 'Ziyarat'
	| 'Other';

export interface CityBlock {
	city: string;
	arrival_date: string | null;
	nights: number;
	hotel_preference: string;
	activities: number;
}

// A single traveller on the trip's manifest. `passport` is optional — the
// itinerary lists names, with the passport shown only when captured.
export interface PassengerName {
	name: string;
	passport: string | null;
}

export type DocumentType =
	| 'passport'
	| 'cnic'
	| 'visa'
	| 'photo'
	| 'vaccination'
	| 'mahram'
	| 'ticket'
	| 'voucher'
	| 'invoice'
	| 'receipt'
	| 'other';

export type ServiceType =
	| 'Flight'
	| 'Hotel'
	| 'Visa'
	| 'Transport'
	| 'Tour'
	| 'Insurance'
	| 'Other';

// Daily rate cards: hotel/transfer/visa are SAR, airline is PKR.
export type RateItemType = 'hotel' | 'transfer' | 'visa' | 'airline';

// Rate Intelligence: canonical hotels + the append-only observation log.
export type HotelCity = 'makkah' | 'madinah' | 'other';
export type ObsRoomType = 'double' | 'triple' | 'quad' | 'sharing' | 'custom';
export type MealPlan = 'RO' | 'BB' | 'HB' | 'FB';
export type RateObservationSource =
	| 'workshop_capture'
	| 'manual_entry'
	| 'rate_sheet_import'
	| 'suggestion_accepted'
	| 'backfill_quotations'
	| 'backfill_rate_cards';

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'archived';

export type QuotationLineType = 'hotel' | 'transfer' | 'visa' | 'ticket' | 'other';

export type ServiceStatus = 'pending' | 'confirmed' | 'cancelled';

// Per-service booking status (on query_services). Distinct from the
// query-level BookingStatus (payment/check-in) defined above.
export type ServiceBookingStatus = 'pending' | 'payment_sent' | 'confirmed' | 'cancelled';

export interface Database {
	public: {
		Tables: {
			users: {
				Row: {
					id: string;
					email: string;
					full_name: string;
					role: UserRole;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id: string;
					email: string;
					full_name: string;
					role?: UserRole;
				};
				Update: Partial<Database['public']['Tables']['users']['Insert']>;
				Relationships: [];
			};
			queries: {
				Row: {
					id: string;
					query_number: string;
					client_name: string;
					client_email: string | null;
					client_phone: string;
					destination: string;
					travel_date: string | null;
					return_date: string | null;
					adults: number;
					children: number;
					infants: number;
					status: QueryStatus;
					booking_status: BookingStatus | null;
					booking_status_locked: boolean;
					assigned_to: string | null;
					notes: string | null;
					cost_price: number;
					selling_price: number;
					profit: number;
					profit_margin: number;
					proposal_sent_date: string | null;
					finalized_date: string | null;
					completed_date: string | null;
					current_proposal_version: number | null;
					advance_payment_amount: number | null;
					advance_payment_date: string | null;
					customer_feedback: string | null;
					stage_notes: Record<string, unknown>;
					// Intake (Phase C)
					passenger_id: string | null;
					created_by_staff: string | null;
					package_type: PackageType | null;
					duration_days: number | null;
					nights_makkah: number | null;
					nights_madinah: number | null;
					hotel_preference: string | null;
					client_preference: string | null;
					customer_plan: string | null;
					quick_note: string | null;
					responded: boolean | null;
					response_text: string | null;
					initial_quotation: string | null;
					stage_changed_at: string | null;
					voucher_sent_at: string | null;
					itinerary_cities: CityBlock[];
					passenger_manifest: PassengerName[];
					trip_country: string | null;
					is_deleted: boolean;
					deleted_at: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					client_name: string;
					client_phone: string;
					destination: string;
					is_deleted?: boolean;
					deleted_at?: string | null;
					client_email?: string | null;
					travel_date?: string | null;
					return_date?: string | null;
					adults?: number;
					children?: number;
					infants?: number;
					status?: QueryStatus;
					booking_status?: BookingStatus | null;
					booking_status_locked?: boolean;
					assigned_to?: string | null;
					notes?: string | null;
					cost_price?: number;
					selling_price?: number;
					// Stage-action fields (written as a query moves through the pipeline).
					proposal_sent_date?: string | null;
					current_proposal_version?: number | null;
					finalized_date?: string | null;
					advance_payment_amount?: number | null;
					advance_payment_date?: string | null;
					completed_date?: string | null;
					customer_feedback?: string | null;
					// Intake (Phase C)
					passenger_id?: string | null;
					created_by_staff?: string | null;
					package_type?: PackageType | null;
					duration_days?: number | null;
					nights_makkah?: number | null;
					nights_madinah?: number | null;
					hotel_preference?: string | null;
					client_preference?: string | null;
					customer_plan?: string | null;
					quick_note?: string | null;
					responded?: boolean | null;
					response_text?: string | null;
					initial_quotation?: string | null;
					stage_changed_at?: string | null;
					voucher_sent_at?: string | null;
					itinerary_cities?: CityBlock[];
					passenger_manifest?: PassengerName[];
					trip_country?: string | null;
				};
				Update: Partial<Database['public']['Tables']['queries']['Insert']>;
				Relationships: [];
			};
			vendors: {
				Row: {
					id: string;
					name: string;
					type: string;
					contact_person: string | null;
					email: string | null;
					phone: string | null;
					whatsapp_number: string | null;
					whatsapp_group: string | null;
					address: string | null;
					balance: number;
					rating: number | null;
					notes: string | null;
					total_business: number;
					total_paid: number;
					total_pending: number;
					total_profit: number;
					service_types: string[];
					location: string | null;
					country: string | null;
					tags: string[];
					is_active: boolean;
					is_deleted: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					type: string;
					contact_person?: string | null;
					email?: string | null;
					phone?: string | null;
					whatsapp_number?: string | null;
					whatsapp_group?: string | null;
					address?: string | null;
					location?: string | null;
					country?: string | null;
					notes?: string | null;
					service_types?: string[];
					is_active?: boolean;
					is_deleted?: boolean;
				};
				Update: Partial<Database['public']['Tables']['vendors']['Insert']>;
				Relationships: [];
			};
			passengers: {
				Row: {
					id: string;
					first_name: string;
					last_name: string;
					email: string | null;
					phone: string;
					whatsapp: string | null;
					cnic: string | null;
					gender: 'male' | 'female' | null;
					city: string | null;
					country: string;
					passport_number: string | null;
					passport_expiry: string | null;
					date_of_birth: string | null;
					nationality: string | null;
					tags: string[];
					status: 'active' | 'inactive';
					is_deleted: boolean;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					first_name: string;
					last_name: string;
					phone: string;
					email?: string | null;
					whatsapp?: string | null;
					cnic?: string | null;
					gender?: 'male' | 'female' | null;
					city?: string | null;
					country?: string;
					passport_number?: string | null;
					passport_expiry?: string | null;
					date_of_birth?: string | null;
					nationality?: string | null;
					notes?: string | null;
					status?: 'active' | 'inactive';
					is_deleted?: boolean;
				};
				Update: Partial<Database['public']['Tables']['passengers']['Insert']>;
				Relationships: [];
			};
			staff: {
				Row: {
					id: string;
					name: string;
					active: boolean;
					created_at: string;
				};
				Insert: { id?: string; name: string; active?: boolean };
				Update: Partial<Database['public']['Tables']['staff']['Insert']>;
				Relationships: [];
			};
			vendor_payments: {
				Row: {
					id: string;
					vendor_id: string;
					booking_id: string | null;
					booking_item_id: string | null;
					query_id: string | null;
					amount: number;
					currency: Currency;
					rate_to_pkr: number;
					payment_date: string | null;
					method: string | null;
					reference: string | null;
					notes: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					vendor_id: string;
					booking_id?: string | null;
					booking_item_id?: string | null;
					query_id?: string | null;
					amount?: number;
					currency?: Currency;
					rate_to_pkr?: number;
					payment_date?: string | null;
					method?: string | null;
					reference?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['vendor_payments']['Insert']>;
				Relationships: [];
			};
			org_settings: {
				Row: {
					id: number;
					company_name: string;
					tagline: string | null;
					logo_url: string | null;
					logo_height: number;
					kaaba_url: string | null;
					kaaba_height: number;
					address: string | null;
					phone: string | null;
					email: string | null;
					website: string | null;
					updated_at: string;
				};
				Insert: {
					id?: number;
					company_name?: string;
					tagline?: string | null;
					logo_url?: string | null;
					logo_height?: number;
					kaaba_url?: string | null;
					kaaba_height?: number;
					address?: string | null;
					phone?: string | null;
					email?: string | null;
					website?: string | null;
				};
				Update: Partial<Database['public']['Tables']['org_settings']['Insert']>;
				Relationships: [];
			};
			query_payments: {
				Row: {
					id: string;
					query_id: string;
					label: string;
					amount: number;
					due_date: string | null;
					status: 'pending' | 'paid';
					paid_date: string | null;
					method: string | null;
					reference: string | null;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					label?: string;
					amount?: number;
					due_date?: string | null;
					status?: 'pending' | 'paid';
					paid_date?: string | null;
					method?: string | null;
					reference?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['query_payments']['Insert']>;
				Relationships: [];
			};
			query_activity: {
				Row: {
					id: string;
					query_id: string;
					kind: string;
					summary: string;
					actor: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					kind?: string;
					summary: string;
					actor?: string | null;
					created_at?: string;
				};
				Update: Partial<Database['public']['Tables']['query_activity']['Insert']>;
				Relationships: [];
			};
			query_replies: {
				Row: {
					id: string;
					query_id: string;
					sender: 'client' | 'us';
					body: string;
					author: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					sender?: 'client' | 'us';
					body: string;
					author?: string | null;
					created_at?: string;
				};
				Update: Partial<Database['public']['Tables']['query_replies']['Insert']>;
				Relationships: [];
			};
			query_services: {
				Row: {
					id: string;
					query_id: string;
					service_type: ServiceType;
					service_description: string;
					vendor: string | null;
					vendor_id: string | null;
					quantity: number;
					cost_price: number;
					selling_price: number;
					pnr: string | null;
					booking_reference: string | null;
					status: ServiceStatus;
					booking_status: ServiceBookingStatus;
					service_date: string | null;
					service_details: Record<string, unknown>;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					service_type: ServiceType;
					service_description: string;
					vendor?: string | null;
					vendor_id?: string | null;
					quantity?: number;
					cost_price?: number;
					selling_price?: number;
					status?: ServiceStatus;
					booking_status?: ServiceBookingStatus;
					service_date?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['query_services']['Insert']>;
				Relationships: [];
			};
			rate_cards: {
				Row: {
					id: string;
					rate_date: string;
					item_type: RateItemType;
					name: string;
					city: string | null;
					vendor_id: string | null;
					hotel_id: string | null;
					currency: Currency;
					cost_price: number;
					selling_price: number;
					unit: string | null;
					occupancy: number | null;
					active: boolean;
					notes: string | null;
					meta: Record<string, unknown>;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					rate_date?: string;
					item_type: RateItemType;
					name: string;
					city?: string | null;
					vendor_id?: string | null;
					hotel_id?: string | null;
					currency: Currency;
					cost_price?: number;
					selling_price?: number;
					unit?: string | null;
					occupancy?: number | null;
					active?: boolean;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['rate_cards']['Insert']>;
				Relationships: [];
			};
			exchange_rates: {
				Row: {
					id: string;
					rate_date: string;
					sar_to_pkr: number;
					usd_to_pkr: number | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					rate_date?: string;
					sar_to_pkr: number;
					usd_to_pkr?: number | null;
				};
				Update: Partial<Database['public']['Tables']['exchange_rates']['Insert']>;
				Relationships: [];
			};
			quotations: {
				Row: {
					id: string;
					query_id: string;
					version: number;
					status: QuotationStatus;
					roe: number;
					usd_rate: number | null;
					adults: number;
					children: number;
					infants: number;
					sar_cost: number;
					sar_sell: number;
					tickets_cost_pkr: number;
					tickets_sell_pkr: number;
					total_cost_pkr: number;
					total_sell_pkr: number;
					profit_pkr: number;
					per_person_pkr: number;
					pp_include_infants: boolean;
					price_modes: string[];
					pp_split: QuotePpSplit | null;
					label: string | null;
					valid_until: string | null;
					inclusions: string[];
					exclusions: string[];
					whatsapp_text: string | null;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					version?: number;
					status?: QuotationStatus;
					roe: number;
					usd_rate?: number | null;
					adults?: number;
					children?: number;
					infants?: number;
					sar_cost?: number;
					sar_sell?: number;
					tickets_cost_pkr?: number;
					tickets_sell_pkr?: number;
					total_cost_pkr?: number;
					total_sell_pkr?: number;
					profit_pkr?: number;
					per_person_pkr?: number;
					pp_include_infants?: boolean;
					price_modes?: string[];
					pp_split?: QuotePpSplit | null;
					label?: string | null;
					valid_until?: string | null;
					inclusions?: string[];
					exclusions?: string[];
					whatsapp_text?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['quotations']['Insert']>;
				Relationships: [];
			};
			quotation_lines: {
				Row: {
					id: string;
					quotation_id: string;
					line_type: QuotationLineType;
					label: string;
					rate_card_id: string | null;
					vendor_id: string | null;
					currency: Currency;
					unit_cost: number;
					unit_sell: number;
					quantity: number;
					line_cost: number;
					line_sell: number;
					meta: Record<string, unknown>;
					created_at: string;
				};
				Insert: {
					id?: string;
					quotation_id: string;
					line_type: QuotationLineType;
					label: string;
					rate_card_id?: string | null;
					vendor_id?: string | null;
					currency: Currency;
					unit_cost?: number;
					unit_sell?: number;
					quantity?: number;
					line_cost?: number;
					line_sell?: number;
					meta?: Record<string, unknown>;
				};
				Update: Partial<Database['public']['Tables']['quotation_lines']['Insert']>;
				Relationships: [];
			};
			bookings: {
				Row: {
					id: string;
					query_id: string;
					quotation_id: string | null;
					roe: number;
					usd_rate: number | null;
					quoted_cost_pkr: number;
					quoted_sell_pkr: number;
					actual_cost_pkr: number;
					actual_sell_pkr: number;
					profit_pkr: number;
					discount_pkr: number;
					discount_note: string | null;
					notes: string | null;
					is_deleted: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					quotation_id?: string | null;
					roe?: number;
					usd_rate?: number | null;
					quoted_cost_pkr?: number;
					quoted_sell_pkr?: number;
					actual_cost_pkr?: number;
					actual_sell_pkr?: number;
					profit_pkr?: number;
					discount_pkr?: number;
					discount_note?: string | null;
					notes?: string | null;
					is_deleted?: boolean;
				};
				Update: Partial<Database['public']['Tables']['bookings']['Insert']>;
				Relationships: [];
			};
			booking_items: {
				Row: {
					id: string;
					booking_id: string;
					line_type: QuotationLineType;
					label: string;
					vendor_id: string | null;
					currency: Currency;
					quoted_cost: number;
					quoted_sell: number;
					actual_cost: number;
					actual_sell: number;
					booking_reference: string | null;
					notes: string | null;
					meta: Record<string, unknown>;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					booking_id: string;
					line_type: QuotationLineType;
					label: string;
					vendor_id?: string | null;
					currency: Currency;
					quoted_cost?: number;
					quoted_sell?: number;
					actual_cost?: number;
					actual_sell?: number;
					booking_reference?: string | null;
					notes?: string | null;
					meta?: Record<string, unknown>;
				};
				Update: Partial<Database['public']['Tables']['booking_items']['Insert']>;
				Relationships: [];
			};
			documents: {
				Row: {
					id: string;
					entity_type: 'query' | 'passenger' | 'vendor' | 'invoice';
					entity_id: string;
					document_type: DocumentType;
					file_name: string;
					file_url: string;
					file_size: number | null;
					mime_type: string | null;
					expiry_date: string | null;
					uploaded_by: string | null;
					notes: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					entity_type: 'query' | 'passenger' | 'vendor' | 'invoice';
					entity_id: string;
					document_type: DocumentType;
					file_name: string;
					file_url: string;
					file_size?: number | null;
					mime_type?: string | null;
					expiry_date?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['documents']['Insert']>;
				Relationships: [];
			};
			hotels: {
				Row: {
					id: string;
					name: string;
					city: HotelCity;
					star_rating: number | null;
					distance_note: string | null;
					aliases: string[];
					active: boolean;
					created_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					city: HotelCity;
					star_rating?: number | null;
					distance_note?: string | null;
					aliases?: string[];
					active?: boolean;
				};
				Update: Partial<Database['public']['Tables']['hotels']['Insert']>;
				Relationships: [];
			};
			rate_observations: {
				Row: {
					id: string;
					hotel_id: string;
					room_type: ObsRoomType | null;
					occupancy: number | null;
					vendor_id: string | null;
					check_in: string | null;
					check_out: string | null;
					rate: number;
					currency: Currency;
					meal_plan: MealPlan;
					source: RateObservationSource;
					query_id: string | null;
					quotation_id: string | null;
					captured_at: string;
					captured_by: string | null;
					invalidated: boolean;
					invalidated_reason: string | null;
					notes: string | null;
				};
				Insert: {
					id?: string;
					hotel_id: string;
					room_type?: ObsRoomType | null;
					occupancy?: number | null;
					vendor_id?: string | null;
					check_in?: string | null;
					check_out?: string | null;
					rate: number;
					currency?: Currency;
					meal_plan?: MealPlan;
					source: RateObservationSource;
					query_id?: string | null;
					quotation_id?: string | null;
					captured_at?: string;
					captured_by?: string | null;
					invalidated?: boolean;
					invalidated_reason?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['rate_observations']['Insert']>;
				Relationships: [];
			};
			hajj_catalogues: {
				Row: {
					id: string;
					code: string;
					name: string;
					season_year: number;
					hijri_year: number | null;
					currency: HajjCurrency;
					mina_category: string | null;
					price_list_date: string | null;
					is_active: boolean;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					code: string;
					name: string;
					season_year: number;
					hijri_year?: number | null;
					currency: HajjCurrency;
					mina_category?: string | null;
					price_list_date?: string | null;
					is_active?: boolean;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_catalogues']['Insert']>;
				Relationships: [];
			};
			hajj_packages: {
				Row: {
					id: string;
					catalogue_id: string;
					code: string;
					alt_code: string | null;
					tier_label: string;
					title: string;
					hotel_focus: string | null;
					series: HajjSeries;
					first_city: 'Makkah' | 'Medinah';
					total_days: number;
					duration_label: string | null;
					is_short: boolean;
					is_shifting: boolean;
					has_aziziya: boolean;
					start_date: string;
					end_date: string;
					notes: string | null;
					commission_per_person: number | null;
					sort_order: number;
					is_active: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					catalogue_id: string;
					code: string;
					alt_code?: string | null;
					tier_label?: string;
					title: string;
					hotel_focus?: string | null;
					series: HajjSeries;
					first_city: 'Makkah' | 'Medinah';
					total_days: number;
					duration_label?: string | null;
					is_short?: boolean;
					is_shifting?: boolean;
					has_aziziya?: boolean;
					start_date: string;
					end_date: string;
					notes?: string | null;
					commission_per_person?: number | null;
					sort_order?: number;
					is_active?: boolean;
				};
				Update: Partial<Database['public']['Tables']['hajj_packages']['Insert']>;
				Relationships: [];
			};
			hajj_package_options: {
				Row: {
					id: string;
					package_id: string;
					code: HajjOptionCode;
					label: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					package_id: string;
					code: HajjOptionCode;
					label?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_package_options']['Insert']>;
				Relationships: [];
			};
			hajj_package_prices: {
				Row: {
					id: string;
					option_id: string;
					room_type: HajjRoomType;
					price: number;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					option_id: string;
					room_type: HajjRoomType;
					price: number;
				};
				Update: Partial<Database['public']['Tables']['hajj_package_prices']['Insert']>;
				Relationships: [];
			};
			hajj_package_days: {
				Row: {
					id: string;
					package_id: string;
					day_no: number;
					date_ad: string;
					date_ad_end: string | null;
					hijri_label: string | null;
					city_label: string | null;
					kind: HajjDayKind;
					hotel_a: string;
					stars_a: number | null;
					hotel_b: string | null;
					stars_b: number | null;
				};
				Insert: {
					id?: string;
					package_id: string;
					day_no: number;
					date_ad: string;
					date_ad_end?: string | null;
					hijri_label?: string | null;
					city_label?: string | null;
					kind?: HajjDayKind;
					hotel_a: string;
					stars_a?: number | null;
					hotel_b?: string | null;
					stars_b?: number | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_package_days']['Insert']>;
				Relationships: [];
			};
			hajj_addons: {
				Row: {
					id: string;
					catalogue_id: string;
					code: string;
					name: string;
					group_name: string;
					description: string | null;
					pricing_kind: HajjAddonKind;
					unit_price: number | null;
					capacity: number | null;
					is_estimate: boolean;
					package_codes: string[] | null;
					sort_order: number;
					is_active: boolean;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					catalogue_id: string;
					code: string;
					name: string;
					group_name: string;
					description?: string | null;
					pricing_kind: HajjAddonKind;
					unit_price?: number | null;
					capacity?: number | null;
					is_estimate?: boolean;
					package_codes?: string[] | null;
					sort_order?: number;
					is_active?: boolean;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_addons']['Insert']>;
				Relationships: [];
			};
			hajj_addon_room_prices: {
				Row: {
					id: string;
					addon_id: string;
					room_type: HajjRoomType;
					price: number;
				};
				Insert: {
					id?: string;
					addon_id: string;
					room_type: HajjRoomType;
					price: number;
				};
				Update: Partial<Database['public']['Tables']['hajj_addon_room_prices']['Insert']>;
				Relationships: [];
			};
			hajj_quotes: {
				Row: {
					id: string;
					query_id: string;
					roe: number;
					notes: string | null;
					created_at: string;
					updated_at: string;
					usd_rate: number | null;
				};
				Insert: {
					id?: string;
					query_id: string;
					roe?: number;
					notes?: string | null;
					usd_rate?: number | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_quotes']['Insert']>;
				Relationships: [];
			};
			hajj_travellers: {
				Row: {
					id: string;
					query_id: string;
					passenger_id: string;
					is_lead: boolean;
					package_id: string;
					option_code: HajjOptionCode;
					room_type: HajjRoomType;
					sell_price: number;
					ticket_airline: string | null;
					ticket_cost_pkr: number;
					ticket_sell_pkr: number;
					notes: string | null;
					sort_order: number;
					created_at: string;
					updated_at: string;
					marital_status: string | null;
					blood_group: BloodGroup | null;
					fiqah: string | null;
					performed_hajj_5y: boolean | null;
					hajj_e_badal: boolean | null;
					group_worker: boolean | null;
					is_diabetic: boolean | null;
					is_smoker: boolean | null;
					profession: string | null;
					mehram_traveller_id: string | null;
					mehram_relation: string | null;
					kin_name: string | null;
					kin_phone: string | null;
					kin_cnic: string | null;
					kin_relation: string | null;
				};
				Insert: {
					id?: string;
					query_id: string;
					passenger_id: string;
					is_lead?: boolean;
					package_id: string;
					option_code?: HajjOptionCode;
					room_type: HajjRoomType;
					sell_price?: number;
					ticket_airline?: string | null;
					ticket_cost_pkr?: number;
					ticket_sell_pkr?: number;
					notes?: string | null;
					sort_order?: number;
					marital_status?: string | null;
					blood_group?: BloodGroup | null;
					fiqah?: string | null;
					performed_hajj_5y?: boolean | null;
					hajj_e_badal?: boolean | null;
					group_worker?: boolean | null;
					is_diabetic?: boolean | null;
					is_smoker?: boolean | null;
					profession?: string | null;
					mehram_traveller_id?: string | null;
					mehram_relation?: string | null;
					kin_name?: string | null;
					kin_phone?: string | null;
					kin_cnic?: string | null;
					kin_relation?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_travellers']['Insert']>;
				Relationships: [];
			};
			hajj_traveller_addons: {
				Row: {
					id: string;
					traveller_id: string;
					addon_id: string;
					qty: number;
					cost_override: number | null;
					sell_price: number | null;
					created_at: string;
					updated_at: string;
					pool_cost: number | null;
					pool_sharers: number | null;
					pool_vehicle: string | null;
				};
				Insert: {
					id?: string;
					traveller_id: string;
					addon_id: string;
					qty?: number;
					cost_override?: number | null;
					sell_price?: number | null;
					pool_cost?: number | null;
					pool_sharers?: number | null;
					pool_vehicle?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_traveller_addons']['Insert']>;
				Relationships: [];
			};
			hajj_commission_receipts: {
				Row: {
					id: string;
					amount: number;
					currency: HajjCurrency | 'PKR';
					received_date: string;
					reference: string | null;
					notes: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					amount: number;
					currency: HajjCurrency | 'PKR';
					received_date?: string;
					reference?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_commission_receipts']['Insert']>;
				Relationships: [];
			};
			hajj_proposals: {
				Row: {
					id: string;
					query_id: string;
					version: number;
					label: string | null;
					status: HajjProposalStatus;
					roe: number;
					usd_rate: number | null;
					snapshot: HajjProposalSnapshot;
					traveller_count: number;
					total_sell_pkr: number;
					total_sell_usd: number | null;
					profit_pkr: number;
					valid_until: string | null;
					whatsapp_text: string | null;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					query_id: string;
					version?: number;
					label?: string | null;
					status?: HajjProposalStatus;
					roe: number;
					usd_rate?: number | null;
					snapshot: HajjProposalSnapshot;
					traveller_count?: number;
					total_sell_pkr?: number;
					total_sell_usd?: number | null;
					profit_pkr?: number;
					valid_until?: string | null;
					whatsapp_text?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_proposals']['Insert']>;
				Relationships: [];
			};
			app_lists: {
				Row: {
					id: string;
					kind: AppListKind;
					name: string;
					sort_order: number;
					active: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					kind: AppListKind;
					name: string;
					sort_order?: number;
					active?: boolean;
				};
				Update: Partial<Database['public']['Tables']['app_lists']['Insert']>;
				Relationships: [];
			};
			transport_vehicles: {
				Row: {
					id: string;
					name: string;
					seats: number | null;
					sort_order: number;
					active: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					seats?: number | null;
					sort_order?: number;
					active?: boolean;
				};
				Update: Partial<Database['public']['Tables']['transport_vehicles']['Insert']>;
				Relationships: [];
			};
			transport_routes: {
				Row: {
					id: string;
					name: string;
					category: TransportRouteCategory;
					sort_order: number;
					active: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					category?: TransportRouteCategory;
					sort_order?: number;
					active?: boolean;
				};
				Update: Partial<Database['public']['Tables']['transport_routes']['Insert']>;
				Relationships: [];
			};
			transport_rates: {
				Row: {
					id: string;
					vehicle_id: string;
					route_id: string;
					vendor_id: string | null;
					currency: 'SAR' | 'USD' | 'PKR';
					cost_price: number;
					selling_price: number;
					rate_date: string;
					note: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					vehicle_id: string;
					route_id: string;
					vendor_id?: string | null;
					currency?: 'SAR' | 'USD' | 'PKR';
					cost_price?: number;
					selling_price?: number;
					rate_date?: string;
					note?: string | null;
				};
				Update: Partial<Database['public']['Tables']['transport_rates']['Insert']>;
				Relationships: [];
			};
			hajj_vendor_payments: {
				Row: {
					id: string;
					amount: number;
					currency: HajjCurrency;
					paid_date: string;
					query_id: string | null;
					reference: string | null;
					notes: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					amount: number;
					currency: HajjCurrency;
					paid_date?: string;
					query_id?: string | null;
					reference?: string | null;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['hajj_vendor_payments']['Insert']>;
				Relationships: [];
			};
			hajj_traveller_extras: {
				Row: {
					id: string;
					traveller_id: string;
					label: string;
					currency: HajjCurrency | 'PKR';
					cost: number;
					sell_price: number;
					sort_order: number;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					traveller_id: string;
					label: string;
					currency?: HajjCurrency | 'PKR';
					cost?: number;
					sell_price?: number;
					sort_order?: number;
				};
				Update: Partial<Database['public']['Tables']['hajj_traveller_extras']['Insert']>;
				Relationships: [];
			};
		};
		Views: Record<string, never>;
		Functions: Record<string, never>;
		Enums: Record<string, never>;
	};
}
