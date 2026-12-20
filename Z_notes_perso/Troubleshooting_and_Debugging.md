
# Scenario: High Load Average

`uptime` # display how long a host has been running,
    the number of logged-in users, and the system load. It reports the load in
    1-minute, 5-minute, and 15-minute averages

`top` # displays information about a system and the processes
running on that host. It provides details like CPU percentage, load average,
memory, and process information. Execute the top command to launch an
interactive real-time dashboard 

# Scenario: High Memory Usage

`free -hm` # provides a quick sanity check on system memory by
displaying used and available memory at the time it is run. Pass the -h and
-m flags to instruct the free command to show all output fields in humanreadable
(-h) format using the mebibyte unit (-m) of measure. In human-readable
format

`vmstat 1 5 ` # provides useful information about processes, memory,
IO, disks, and CPU activity. It can report this data over a period of time,
which is an upgrade over the free command and makes trends much easier
to spot. You’ll pass two parameters to the vmstat command: delay, which
specifies the time delay between each of the polling counts, and count,
which specifies the number of times vmstat will fetch data until it quits.

`ps`
`ps -efly --sort=-rss | head` # If memory usage is high on the host, you’ll want to check all the running
processes to find where the memory is being used. The ps command provides
a snapshot of the current processes on a host. You’ll use some flags
to narrow down the results and show only the top-10 hosts sorted by most
memory.

# Scenario: High iowait

`iostat -xz 1 20` # reports CPU and I/O stats for devices, so
it’s a great tool to help you determine whether your system is experiencing
any iowait.

`sudo iotop -oPab` # displays I/O usage in a top-like format. Not only does
it provide an overview of I/O on the host, but it lets you drill down to the
process level to locate any processes that might be causing a lot of disk I/O.

# Scenario: Hostname Resolution Failure  (DNS resolution failure)

resolv.conf
`resolvectl status` # details about the uplink DNS servers
currently in use.

`resolvectl dns`  # To see what DNS servers the resolver points to upstream, enter the
following command:

`dig google.com` # command line tool queries DNS servers and displays the results.

# Scenario: Out of Disk Space
`df` # displays the free disk space on all the mounted filesystems on a host. It has multiple options, but the -h flag (for human-readable) is
probably all you’ll need

`find` # searches the filesystem for directories and files, and you can filter it to narrow down the search by looking for files that match only certain criteria or a specific directory. You can also locate files by their sizes
on disk.
`sudo find / -type f -size +100M -exec du -ah {} + | sort -hr | head`

`lsof` # to list open files on a host. Files on a Linux host can be regular files, directories, or sockets, to name just a few. You can search for files owned by a particular process or by a specific user.
You’ll use lsof, which requires elevated privileges, to find the process writing to the /var/log/php7.2-fpm.log file
`sudo lsof /var/log/php7.2-fpm.log`

`logrotate`

# Scenario: Connection Refused

`Failed to connect to api.smith.lab port 8080: Connection refused`

`curl` # to check whether a web server is responding to requests
or just want to fetch some data or a file, turn to the curl command.

`ss`  or `netstat`(legacy) # (socket statistics) command is used to dump socket information on
a host.
`sudo ss -l -n -p | grep 8080`

`tcpdump` # verify network traffic on a host 
`sudo tcpdump -ni any tcp port 8080`

# Searching Logs

`/var/log/syslog` # The syslog file contains general global system messages for the Linux OS.

`/var/log/auth.log` # file contains information regarding authorization and authentication
events.

`/var/log/kern.log` # The kern.log is a good place to look for Linux kernel messages, such as hardwareissues or general information related to the Linux kernel.

`/var/log/dmesg` # The dmesg log contains bootup messages from the host since last boot time.
These messages can be anything from a USB device being recognized to a
possible SYN packet flood attack.

`journalctl`  # On a host that is using systemd, all of these common logs are stored in a
single binary stream called a journal, which is orchestrated by the journald
daemon.
`sudo journalctl -r` 
`sudo journalctl -r --since "2 hours ago"`
`sudo journalctl -r -u ssh`
`sudo journalctl -r -u ssh -p err`  
`sudo journalctl -r -u ssh -g "session opened"`

# Parsing Logs

`grep` # command allows you to search for a pattern quickly
`grep "10.0.2.33" /var/log/syslog` 
`grep "user NOT in sudoers" /var/log/auth.log`
`grep -B 5 "user NOT in sudoers" /var/log/auth.log`

`awk` # command can search for specific patterns like grep does, but it can
also filter out information from any column.
`sudo awk '{print $2}' /var/log/auth.log`

# Probing Processes

`strace` # command traces system calls and signals, allowing you to attach
to a process and gain valuable knowledge in real time
`sudo strace -s 128 -p 19419`
`sudo strace -p 28485 -c`  