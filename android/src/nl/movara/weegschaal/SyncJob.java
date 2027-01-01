package nl.movara.weegschaal;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Kijkt ongeveer elk uur of er een nieuwe meting is, ook als de app dicht is. */
public final class SyncJob extends JobService {
    private static final int ID = 1;
    static void schedule(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js.getPendingJob(ID) != null) return;
        js.schedule(new JobInfo.Builder(ID, new ComponentName(c, SyncJob.class)).setPeriodic(60 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
    static void cancel(Context c) { c.getSystemService(JobScheduler.class).cancel(ID); }

    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> jobFinished(p, Sync.run(this))).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}
