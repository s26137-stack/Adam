(() => {
  const config = window.SKILLSWAP_SUPABASE_CONFIG;
  const sdk = window.supabase;
  let client = null;
  let user = null;

  function isConfigured() {
    return Boolean(config && config.url && config.publishableKey && sdk && sdk.createClient);
  }

  async function initialize() {
    if (!isConfigured()) return { configured: false };
    client = sdk.createClient(config.url, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });

    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (sessionData.session) {
      user = sessionData.session.user;
    } else {
      const { data, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      user = data.user;
    }

    return { configured: true, userId: user.id };
  }

  async function getProfile() {
    const { data, error } = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    return data ? profileFromRow(data) : null;
  }

  async function saveProfile(profile) {
    const row = {
      id: user.id,
      name: profile.name,
      neighborhood: profile.neighborhood,
      teach: profile.teach,
      teach_description: profile.teachDescription || "",
      learn: profile.learn
    };
    const { data, error } = await client.from("profiles").upsert(row).select("*").single();
    if (error) throw error;
    return profileFromRow(data);
  }

  async function getProfiles() {
    const { data, error } = await client.from("profiles")
      .select("id,name,neighborhood,teach,teach_description,learn")
      .neq("id", user.id)
      .order("name");
    if (error) throw error;
    return data.map(profileFromRow);
  }

  async function getSwaps() {
    const { data: rows, error } = await client.from("swap_requests")
      .select("*")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false });
    if (error) throw error;
    if (!rows.length) return [];

    const ids = [...new Set(rows.map(row => row.sender_id === user.id ? row.recipient_id : row.sender_id))];
    const [{ data: people, error: peopleError }, { data: feedback, error: feedbackError }] = await Promise.all([
      client.from("profiles").select("id,name").in("id", ids),
      client.from("swap_feedback").select("swap_id,rating,comment").eq("author_id", user.id).in("swap_id", rows.map(row => row.id))
    ]);
    if (peopleError) throw peopleError;
    if (feedbackError) throw feedbackError;
    const names = new Map(people.map(person => [person.id, person.name]));
    const notes = new Map(feedback.map(item => [item.swap_id, item]));

    return rows.filter(row => ["pending", "upcoming", "completed"].includes(row.status)).map(row => {
      const personId = row.sender_id === user.id ? row.recipient_id : row.sender_id;
      const note = notes.get(row.id);
      return {
        id: row.id,
        personId,
        personName: names.get(personId) || "Neighbor",
        senderId: row.sender_id,
        recipientId: row.recipient_id,
        summary: row.summary,
        message: row.message,
        time: row.suggested_at,
        place: row.place,
        status: row.status,
        source: "supabase",
        feedback: note ? { rating: note.rating, comment: note.comment } : null
      };
    });
  }

  async function createSwap(person, values, summary) {
    const { error } = await client.from("swap_requests").insert({
      sender_id: user.id,
      recipient_id: person.id,
      summary,
      message: values.message,
      suggested_at: new Date(values.time).toISOString(),
      place: values.place,
      status: "pending"
    });
    if (error) throw error;
  }

  async function updateSwap(action, id) {
    const procedures = {
      accept: "accept_swap_request",
      decline: "decline_swap_request",
      cancel: "cancel_swap_request",
      complete: "complete_swap_request"
    };
    const { error } = await client.rpc(procedures[action], { p_swap_id: id });
    if (error) throw error;
  }

  async function saveFeedback(id, rating, comment) {
    const { error } = await client.rpc("leave_swap_feedback", {
      p_swap_id: id,
      p_rating: rating,
      p_comment: comment
    });
    if (error) throw error;
  }

  async function reportUser(profileId, reason) {
    const { error } = await client.from("user_reports").insert({
      reporter_id: user.id,
      reported_user_id: profileId,
      reason
    });
    if (error) throw error;
  }

  function profileFromRow(row) {
    return {
      id: row.id,
      name: row.name,
      neighborhood: row.neighborhood,
      teach: row.teach,
      teachDescription: row.teach_description,
      learn: row.learn
    };
  }

  window.skillSwapBackend = {
    isConfigured,
    userId: () => user?.id || null,
    initialize,
    getProfile,
    saveProfile,
    getProfiles,
    getSwaps,
    createSwap,
    updateSwap,
    saveFeedback,
    reportUser
  };
})();
