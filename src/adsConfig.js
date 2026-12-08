// Public Supabase settings for sponsor submissions and approved ad delivery.
// The anon/publishable key is safe for the browser only when the SQL policies
// in docs/sponsor-ads.sql are enabled. Never place a service-role key here.
export const SPONSOR_ADS_CONFIG = {
  supabaseUrl: 'https://npnqpzkrkzntefyvexkm.supabase.co',
  anonKey: 'sb_publishable_2CwporLV527XfNwM8dEUDw_O1Wo1a5-',
  bucket: 'sponsor-media'
};
